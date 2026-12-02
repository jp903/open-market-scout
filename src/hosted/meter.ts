// SPDX-License-Identifier: AGPL-3.0-only
import { existsSync, readFileSync, writeFileSync } from "node:fs";

export const MONTHLY_LIMIT = 10_000;

interface State { month: string; counts: Record<string, number>; seen: Record<string, true> }

/** Per-key monthly meter. Repeating the same request id (idempotency key) does not count twice. */
export class Meter {
  private s: State;
  constructor(private path?: string, private limit = MONTHLY_LIMIT, private now: () => Date = () => new Date()) {
    this.s = path && existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { month: "", counts: {}, seen: {} };
  }
  private roll() {
    const m = this.now().toISOString().slice(0, 7);
    if (this.s.month !== m) this.s = { month: m, counts: {}, seen: {} };
  }
  /** Returns allowed=false when over the monthly limit. */
  record(keyId: string, requestId?: string): { allowed: boolean; used: number; limit: number; duplicate: boolean } {
    this.roll();
    const used0 = this.s.counts[keyId] ?? 0;
    const sid = requestId ? `${keyId}:${requestId}` : null;
    if (sid && this.s.seen[sid]) return { allowed: true, used: used0, limit: this.limit, duplicate: true };
    if (used0 >= this.limit) return { allowed: false, used: used0, limit: this.limit, duplicate: false };
    this.s.counts[keyId] = used0 + 1;
    if (sid) this.s.seen[sid] = true;
    if (this.path) writeFileSync(this.path, JSON.stringify(this.s));
    return { allowed: true, used: used0 + 1, limit: this.limit, duplicate: false };
  }
}
