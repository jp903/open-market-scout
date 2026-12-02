// SPDX-License-Identifier: AGPL-3.0-only
// Local paid API (not deployed). Serves only U.S.-government-input data from data/paid/forecast.json.
import { createServer, type IncomingMessage, type Server } from "node:http";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fail, ok, paymentRequired, type Envelope } from "../envelope.js";
import { KeyStore } from "./keystore.js";
import { Meter } from "./meter.js";
import { Usage } from "../usage.js";
import { PAYMENT_LINK } from "../config.js";

export interface HostedOpts { paidDataPath: string; keystore: KeyStore; meter: Meter; stripeSecret?: string; usage?: Usage; adminToken?: string; publicUrl?: string; now?: () => number }
export interface Handle { server: Server; pending: Map<string, string> }

/** Verify a Stripe-Signature header: t=<unix>,v1=<hex hmac sha256 of `${t}.${body}`>. */
export function verifyStripeSignature(body: string, header: string | undefined, secret: string, nowSec = Math.floor(Date.now() / 1000), toleranceSec = 300): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(nowSec - t) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${body}`).digest("hex");
  const a = Buffer.from(expected), b = Buffer.from(parts.v1 ?? "");
  return a.length === b.length && timingSafeEqual(a, b);
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((res, rej) => { let s = ""; req.on("data", (c) => { s += c; if (s.length > 1e6) rej(new Error("too large")); }); req.on("end", () => res(s)); req.on("error", rej); });
}

export function createHosted(o: HostedOpts): Handle {
  const paid = JSON.parse(readFileSync(o.paidDataPath, "utf8"));
  const usage = o.usage ?? new Usage(null);
  const pending = new Map<string, string>(); // checkout session -> key, held in memory until claimed once
  const assumptions = [
    "Forecast is a model estimate (ridge regression) of the next four quarters' FHFA house price index change, not a prediction of any home's value.",
    "80% range comes from out-of-sample walk-forward residuals for the metro's size bucket; real outcomes can fall outside it.",
    "Inputs are U.S. government public-domain data plus the Freddie Mac PMMS rate; see sources[] for each input's license.",
  ];
  const sources = paid.meta.inputs.map((i: any) => ({ name: i.input, license: i.license }));
  const send = (res: any, env: Envelope) => { res.writeHead(env.status, { "Content-Type": "application/json" }); res.end(JSON.stringify(env)); };
  const find = (q: string) => {
    const s = decodeURIComponent(q).trim().toLowerCase();
    const f = paid.forecasts.find((x: any) => x.cbsa === s) ?? paid.forecasts.find((x: any) => (x.name ?? "").toLowerCase().startsWith(s)) ?? paid.forecasts.find((x: any) => (x.name ?? "").toLowerCase().includes(s));
    return f ?? null;
  };
  const bt = paid.meta.backtest;
  const backtestNote = bt.model_beats_naive && (bt.model.corr ?? 0) >= (bt.naive_trailing_4q.corr ?? 0)
    ? "In backtest the model beat the trailing-growth baseline on error and correlation."
    : bt.model_beats_naive
      ? "In backtest the model had lower average error than the trailing-growth baseline but a lower correlation with outcomes; treat it as a modest improvement."
      : "In backtest the model did NOT beat the trailing-growth baseline; the baseline value is provided alongside.";

  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/health") return send(res, ok({ ok: true }, [], []));
      if (req.method === "GET" && url.pathname === "/go/checkout") {
        usage.checkoutClick();
        res.writeHead(302, { Location: PAYMENT_LINK }); return res.end();
      }
      if (req.method === "GET" && url.pathname === "/v1/stats") {
        if (!o.adminToken) return send(res, fail(503, "stats_disabled", "OMS_ADMIN_TOKEN is not set."));
        const hh = req.headers.authorization;
        const tok = (hh && /^Bearer (.+)$/.exec(hh)?.[1]) || "";
        const a = Buffer.from(tok), b = Buffer.from(o.adminToken);
        if (a.length !== b.length || !timingSafeEqual(a, b)) return send(res, fail(401, "unauthorized", "Admin token required."));
        return send(res, ok(usage.snapshot(), [], []));
      }
      if (req.method === "POST" && url.pathname === "/v1/stripe/webhook") {
        if (!o.stripeSecret) return send(res, fail(503, "webhook_disabled", "No webhook secret configured."));
        const body = await readBody(req);
        if (!verifyStripeSignature(body, req.headers["stripe-signature"] as string | undefined, o.stripeSecret, o.now ? o.now() : undefined)) return send(res, fail(400, "bad_signature", "Signature check failed."));
        const ev = JSON.parse(body);
        if (ev.type === "checkout.session.completed" && ev.data?.object?.id) {
          const { key } = o.keystore.createKey("agent", ev.livemode === false || ev.livemode === undefined);
          pending.set(String(ev.data.object.id), key);
        }
        return send(res, ok({ received: true }, [], []));
      }
      const claim = /^\/v1\/claim\/([\w-]+)$/.exec(url.pathname);
      if (req.method === "GET" && claim) {
        const key = pending.get(claim[1]);
        if (!key) return send(res, fail(404, "nothing_to_claim", "No unclaimed key for this session."));
        pending.delete(claim[1]); // shown once
        return send(res, { ...ok({ api_key: key, note: "Store this now; it is shown once and only a hash is kept." }, [], []) });
      }
      if (!url.pathname.startsWith("/v1/")) return send(res, fail(404, "not_found", "Unknown path."));
      // paid routes
      const h = req.headers.authorization;
      const key = (h && /^Bearer (.+)$/.exec(h)?.[1]) || (req.headers["x-api-key"] as string | undefined);
      if (!key) { usage.upgradePrompt(); return send(res, paymentRequired(`${o.publicUrl ?? "http://" + (req.headers.host ?? "localhost")}/go/checkout`)); }
      const rec = o.keystore.verify(key);
      if (!rec) return send(res, fail(401, "invalid_key", "That key is not recognized or was revoked."));
      const m = o.meter.record(rec.id, req.headers["idempotency-key"] as string | undefined);
      if (!m.allowed) return send(res, fail(429, "quota_exceeded", `Monthly limit of ${m.limit} calls reached.`));
      const quota = { used: m.used, limit: m.limit };
      usage.toolCall(url.pathname.startsWith("/v1/forecast") ? "forecast_12m" : "bulk_export");
      const fc = /^\/v1\/forecast\/(.+)$/.exec(url.pathname);
      if (req.method === "GET" && fc) {
        const f = find(fc[1]);
        if (!f) return send(res, fail(404, "metro_not_found", "No forecast for that metro (needs FHFA CBSA-level data, BEA income and BLS unemployment)."));
        return send(res, { ...ok({ forecast: f, backtest: { ...bt, by_year: undefined }, backtest_note: backtestNote }, assumptions, sources), usage: quota } as Envelope);
      }
      if (req.method === "GET" && url.pathname === "/v1/export") {
        const limit = Math.min(1000, Math.max(1, Number(url.searchParams.get("limit") ?? 100) || 100));
        const fmap = new Map(paid.forecasts.map((f: any) => [f.cbsa, f]));
        const rows = paid.gov_fields.slice(0, limit).map((g: any) => ({ ...g, forecast: fmap.get(g.cbsa) ?? null }));
        return send(res, { ...ok({ rows, count: rows.length, backtest_note: backtestNote }, assumptions, sources), usage: quota } as Envelope);
      }
      return send(res, fail(404, "not_found", "Unknown path."));
    } catch (e) {
      return send(res, fail(500, "internal_error", (e as Error).message));
    }
  });
  return { server, pending };
}

// Run directly: OMS_PAID_DATA, OMS_KEYSTORE, OMS_METER, STRIPE_WEBHOOK_SECRET (test), PORT
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const h = createHosted({
    paidDataPath: process.env.OMS_PAID_DATA ?? "data/paid/forecast.json",
    keystore: new KeyStore(process.env.OMS_KEYSTORE ?? "data/paid/keys.json"),
    meter: new Meter(process.env.OMS_METER ?? "data/paid/meter.json"),
    stripeSecret: process.env.STRIPE_WEBHOOK_SECRET,
    usage: new Usage(process.env.OMS_HOSTED_USAGE_FILE ?? "data/paid/usage.json"),
    adminToken: process.env.OMS_ADMIN_TOKEN,
    publicUrl: process.env.OMS_PUBLIC_URL,
  });
  const port = Number(process.env.PORT ?? 8787);
  h.server.listen(port, "127.0.0.1", () => console.log(`open-market-scout hosted API (local) on 127.0.0.1:${port}`));
}
