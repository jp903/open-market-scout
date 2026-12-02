// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac, randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { createHosted, verifyStripeSignature } from "../src/hosted/server.js";
import { KeyStore, hashKey } from "../src/hosted/keystore.js";
import { Meter } from "../src/hosted/meter.js";
import { forecast_12m, bulk_export } from "../src/tools.js";
import { PAYMENT_LINK } from "../src/config.js";

const fixture = {
  meta: {
    inputs: [{ input: "FHFA HPI", license: "public domain" }],
    backtest: { model: { corr: 0.3 }, naive_trailing_4q: { corr: 0.4 }, model_beats_naive: true },
  },
  forecasts: [{ cbsa: "18140", name: "Columbus, OH", forecast_pct: 0.02, low_80_pct: -0.03, high_80_pct: 0.07, naive_pct: 0.03 }],
  gov_fields: [{ cbsa: "18140", name: "Columbus, OH", hpi_latest: 350 }],
};
let base = "", key = "", close = () => {}, ks: KeyStore, handle: ReturnType<typeof createHosted>;
const SECRET = randomBytes(16).toString("hex"); // test-only, generated per run

beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), "oms-"));
  const p = join(dir, "f.json");
  writeFileSync(p, JSON.stringify(fixture));
  ks = new KeyStore(join(dir, "keys.json"));
  handle = createHosted({ paidDataPath: p, keystore: ks, meter: new Meter(undefined, 3), stripeSecret: SECRET });
  await new Promise<void>((r) => handle.server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(handle.server.address() as AddressInfo).port}`;
  key = ks.createKey().key;
  close = () => handle.server.close();
});
afterAll(() => close());

describe("paywall", () => {
  it("tool without key -> 402 payment_required with upgrade url", async () => {
    delete process.env.OMS_API_KEY;
    for (const r of [await forecast_12m({ metro: "Columbus" }), await bulk_export({})]) {
      expect(r.status).toBe(402);
      expect(r.error).toBe("payment_required");
      expect(r.upgrade?.url).toBe(PAYMENT_LINK);
    }
  });
  it("hosted without key -> 402; bad key -> 401", async () => {
    expect((await fetch(`${base}/v1/forecast/18140`)).status).toBe(402);
    expect((await fetch(`${base}/v1/forecast/18140`, { headers: { Authorization: "Bearer nope" } })).status).toBe(401);
  });
  it("with test key returns data, never echoes key, no zillow/realtor fields", async () => {
    const r = await fetch(`${base}/v1/forecast/Columbus`, { headers: { Authorization: `Bearer ${key}` } });
    const text = await r.text();
    expect(r.status).toBe(200);
    expect(text).not.toContain(key);
    expect(text).not.toMatch(/zillow|realtor|zhvi|zori/i);
    expect(JSON.parse(text).data.forecast.cbsa).toBe("18140");
    const e = await (await fetch(`${base}/v1/export`, { headers: { "x-api-key": key } })).text();
    expect(e).not.toContain(key);
    expect(e).not.toMatch(/zillow|realtor|zhvi|zori/i);
  });
  it("MCP client path works with env key + url and sends idempotency", async () => {
    process.env.OMS_API_KEY = key; process.env.OMS_HOSTED_URL = base;
    const r = await forecast_12m({ metro: "18140" }, "req-1");
    delete process.env.OMS_API_KEY; delete process.env.OMS_HOSTED_URL;
    expect(r.status).toBe(200);
    expect(JSON.stringify(r)).not.toContain(key);
  });
});

describe("keys, meter, stripe", () => {
  it("stores only hashes", () => {
    const rec = ks.verify(key)!;
    expect(rec.hash).toBe(hashKey(key));
    expect(JSON.stringify(rec)).not.toContain(key);
    expect(ks.verify("x")).toBeNull();
  });
  it("meter is idempotent and enforces limit", () => {
    const m = new Meter(undefined, 2);
    expect(m.record("k", "a").used).toBe(1);
    expect(m.record("k", "a").duplicate).toBe(true);
    expect(m.record("k", "b").used).toBe(2);
    expect(m.record("k", "c").allowed).toBe(false);
  });
  it("verifies stripe signatures and issues a key once", async () => {
    const body = JSON.stringify({ type: "checkout.session.completed", livemode: false, data: { object: { id: "cs_test_1" } } });
    const t = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", SECRET).update(`${t}.${body}`).digest("hex");
    expect(verifyStripeSignature(body, `t=${t},v1=${sig}`, SECRET)).toBe(true);
    expect(verifyStripeSignature(body, `t=${t},v1=${sig}0`, SECRET)).toBe(false);
    expect(verifyStripeSignature(body, `t=${t - 1000},v1=${sig}`, SECRET)).toBe(false);
    const bad = await fetch(`${base}/v1/stripe/webhook`, { method: "POST", body, headers: { "stripe-signature": `t=${t},v1=bad` } });
    expect(bad.status).toBe(400);
    const good = await fetch(`${base}/v1/stripe/webhook`, { method: "POST", body, headers: { "stripe-signature": `t=${t},v1=${sig}` } });
    expect(good.status).toBe(200);
    const c1 = await fetch(`${base}/v1/claim/cs_test_1`);
    expect(c1.status).toBe(200);
    expect((await fetch(`${base}/v1/claim/cs_test_1`)).status).toBe(404);
  });
  it("quota returns 429", async () => {
    const k2 = ks.createKey().key;
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await fetch(`${base}/v1/forecast/18140`, { headers: { Authorization: `Bearer ${k2}` } })).status);
    expect(codes).toContain(429);
  });
});
