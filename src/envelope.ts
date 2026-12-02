// SPDX-License-Identifier: AGPL-3.0-only
import { DISCLAIMER, PAYMENT_LINK, PAYMENT_MODE, CONTACT_EMAIL, TEST_MODE_LABEL } from "./config.js";

export interface SourceRef { name: string; license?: string; url?: string; vintage?: string }
export interface Envelope<T = unknown> {
  status: number;
  data?: T;
  error?: string;
  note?: string;
  message?: string;
  upgrade?: { url: string; mode: string; contact: string };
  attribution?: string;
  assumptions: string[];
  sources: SourceRef[];
  disclaimer: string;
}

export function ok<T>(data: T, assumptions: string[], sources: SourceRef[], attribution?: string): Envelope<T> {
  return { status: 200, data, ...(attribution ? { attribution } : {}), assumptions, sources, disclaimer: DISCLAIMER };
}

export function fail(status: number, error: string, message: string, extra: Partial<Envelope> = {}): Envelope {
  return { status, error, message, assumptions: [], sources: [], disclaimer: DISCLAIMER, ...extra };
}

export function paymentRequired(checkoutUrl: string = PAYMENT_LINK): Envelope {
  return fail(402, "payment_required", "This tool needs an Agent key. Get one with the link below, then set OMS_API_KEY and OMS_HOSTED_URL.", {
    note: TEST_MODE_LABEL,
    upgrade: { url: checkoutUrl, mode: PAYMENT_MODE, contact: CONTACT_EMAIL },
  });
}
