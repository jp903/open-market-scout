// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Usage } from "../src/usage.js";
import { createHosted } from "../src/hosted/server.js";
import { KeyStore } from "../src/hosted/keystore.js";
import { Meter } from "../src/hosted/meter.js";
import { forecast_12m } from "../src/tools.js";
import { PAYMENT_LINK, TEST_MODE_LABEL } from "../src/config.js";

describe("usage counter", () => {
  it("counts tool calls, clients, 402s and clicks per UTC day; stores nothing else", () => {
    const f = join(mkdtempSync(join(tmpdir(), "oms-u-")), "usage.json");
    const u = new Usage(f, () => new Date("2026-12-01T23:59:00Z"));
    u.toolCall("market_snapshot"); u.toolCall("market_snapshot"); u.client("claude-desktop", "1.2.3"); u.upgradePrompt(); u.checkoutClick();
    const snap = new Usage(f).snapshot();
    expect(Object.keys(snap.days)).toEqual(["2026-12-01"]);
    const d = snap.days["2026-12-01"];
    expect(d.tool_calls.market_snapshot).toBe(2);
    expect(d.clients["claude-desktop@1.2.3"]).toBe(1);
    expect(d.upgrade_prompts).toBe(1);
    expect(d.checkout_clicks).toBe(1);
    expect(readFileSync(f, "utf8")).not.toMatch(/"metro"|api_key|Bearer/);
  });

  it("402 response carries the exact test-mode note", async () => {
    delete process.env.OMS_API_KEY;
    const r = await forecast_12m({ metro: "Columbus" });
    expect(r.status).toBe(402);
    expect(r.note).toBe("Test mode, no real charges yet");
    expect(TEST_MODE_LABEL).toBe("Test mode, no real charges yet");
  });

  it("stdio server counts handshake client name+version, tool calls and 402s, without arguments", async () => {
    const f = join(mkdtempSync(join(tmpdir(), "oms-s-")), "usage.json");
    const t = new StdioClientTransport({ command: process.execPath, args: ["dist/src/mcp.js"], env: { ...(process.env as Record<string, string>), OMS_USAGE_FILE: f, OMS_API_KEY: "", OMS_HOSTED_URL: "" } });
    const c = new Client({ name: "usage-test", version: "9.9.9" });
    await c.connect(t);
    await c.callTool({ name: "forecast_12m", arguments: { metro: "SECRET-ARG-METRO" } });
    await c.close();
    const raw = readFileSync(f, "utf8");
    const d = Object.values(JSON.parse(raw).days)[0] as any;
    expect(d.clients["usage-test@9.9.9"]).toBe(1);
    expect(d.tool_calls.forecast_12m).toBe(1);
    expect(d.upgrade_prompts).toBe(1);
    expect(raw).not.toContain("SECRET-ARG-METRO");
  });

  it("hosted: /go/checkout counts then 302s to PAYMENT_LINK; /v1/stats needs the admin token; 402 points at /go/checkout", async () => {
    const dir = mkdtempSync(join(tmpdir(), "oms-h-"));
    const p = join(dir, "f.json");
    writeFileSync(p, JSON.stringify({ meta: { inputs: [], backtest: { model: {}, naive_trailing_4q: {}, model_beats_naive: true } }, forecasts: [], gov_fields: [] }));
    const admin = "admin-" + Math.random().toString(36).slice(2);
    const h = createHosted({ paidDataPath: p, keystore: new KeyStore(join(dir, "k.json")), meter: new Meter(undefined, 3), usage: new Usage(null), adminToken: admin });
    await new Promise<void>((r) => h.server.listen(0, "127.0.0.1", r));
    const base = "http://127.0.0.1:" + (h.server.address() as AddressInfo).port;
    try {
      const go = await fetch(base + "/go/checkout", { redirect: "manual" });
      expect(go.status).toBe(302);
      expect(go.headers.get("location")).toBe(PAYMENT_LINK);
      const nokey = (await (await fetch(base + "/v1/forecast/x")).json()) as any;
      expect(nokey.status).toBe(402);
      expect(nokey.note).toBe(TEST_MODE_LABEL);
      expect(nokey.upgrade.url).toBe(base + "/go/checkout");
      expect((await fetch(base + "/v1/stats")).status).toBe(401);
      const st = (await (await fetch(base + "/v1/stats", { headers: { Authorization: "Bearer " + admin } })).json()) as any;
      const d = Object.values(st.data.days)[0] as any;
      expect(d.checkout_clicks).toBe(1);
      expect(d.upgrade_prompts).toBe(1);
      expect(JSON.stringify(st)).not.toContain(admin);
    } finally { h.server.close(); }
  });
});
