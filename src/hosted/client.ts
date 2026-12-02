// SPDX-License-Identifier: AGPL-3.0-only
import { fail, paymentRequired, type Envelope } from "../envelope.js";

/** Call the hosted paid API. No key -> 402 payment_required. The key is only sent as a Bearer header and never echoed. */
export async function callHosted(path: string, opts: { key?: string; url?: string; requestId?: string } = {}): Promise<Envelope> {
  const key = opts.key ?? process.env.OMS_API_KEY;
  const base = opts.url ?? process.env.OMS_HOSTED_URL;
  const checkout = base ? base.replace(/\/$/, "") + "/go/checkout" : undefined;
  if (!key) return paymentRequired(checkout);
  if (!base) return fail(503, "hosted_unavailable", "OMS_HOSTED_URL is not set, so the paid API cannot be reached.");
  try {
    const res = await fetch(base.replace(/\/$/, "") + path, {
      headers: { Authorization: `Bearer ${key}`, "Idempotency-Key": opts.requestId ?? crypto.randomUUID(), "User-Agent": "open-market-scout-mcp" },
    });
    const body = (await res.json()) as Envelope;
    return { ...body, status: res.status };
  } catch (e) {
    return fail(502, "hosted_unreachable", `Could not reach the hosted API: ${(e as Error).message.replace(key, "[key]")}`);
  }
}
