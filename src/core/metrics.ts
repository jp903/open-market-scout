// SPDX-License-Identifier: AGPL-3.0-only
// Pure metric functions: no I/O.

export type Num = number | null;

export function isNum(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x);
}

/** v1/v0 - 1, null if either missing or v0 <= 0. */
export function pctChange(v1: Num | undefined, v0: Num | undefined): Num {
  if (!isNum(v1) || !isNum(v0) || v0 <= 0) return null;
  return v1 / v0 - 1;
}

export function mean(xs: Array<Num | undefined>): Num {
  const v = xs.filter(isNum);
  if (v.length === 0) return null;
  return v.reduce((a, b) => a + b, 0) / v.length;
}

/** Value `lag` steps before the last element of a series. */
export function lagged<T>(xs: T[], lag: number): T | undefined {
  return xs[xs.length - 1 - lag];
}

/** Monthly standard fixed-rate payment (principal + interest). rate is annual percent, e.g. 6.5. */
export function monthlyPI(principal: number, annualRatePct: number, years: number): number {
  const n = years * 12;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

/** P&I on (ltv * value) plus tax/insurance (annual share of value, /12). */
export function monthlyPayment(value: number, ratePct: number, ltv: number, years: number, taxInsRate: number): number {
  return monthlyPI(value * ltv, ratePct, years) + (value * taxInsRate) / 12;
}

/** ratio_now / mean(ratios) - 1; ratios includes the latest. */
export function overvaluation(ratios: Array<Num | undefined>): Num {
  const v = ratios.filter(isNum);
  if (v.length < 2) return null;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  if (m === 0) return null;
  return v[v.length - 1] / m - 1;
}

/** Percentile rank in [0,1] of each value among non-null values (average rank for ties); null stays null. */
export function percentileRanks(xs: Num[]): Num[] {
  const idx = xs.map((v, i) => ({ v, i })).filter((o) => isNum(o.v)) as { v: number; i: number }[];
  const n = idx.length;
  const out: Num[] = xs.map(() => null);
  if (n === 0) return out;
  if (n === 1) { out[idx[0].i] = 0.5; return out; }
  const sorted = [...idx].sort((a, b) => a.v - b.v);
  let k = 0;
  while (k < n) {
    let j = k;
    while (j + 1 < n && sorted[j + 1].v === sorted[k].v) j++;
    const avg = (k + j) / 2 / (n - 1);
    for (let t = k; t <= j; t++) out[sorted[t].i] = avg;
    k = j + 1;
  }
  return out;
}

/** Equal-weight composite of percentile-rank columns (each already signed so higher = stronger), x100. Needs minPresent. */
export function composite(rankCols: Num[][], minPresent: number): Num[] {
  const n = rankCols[0]?.length ?? 0;
  const out: Num[] = [];
  for (let i = 0; i < n; i++) {
    const vals = rankCols.map((c) => c[i]).filter(isNum);
    out.push(vals.length >= minPresent ? (vals.reduce((a, b) => a + b, 0) / vals.length) * 100 : null);
  }
  return out;
}

export function quantile(sortedAsc: number[], q: number): number {
  if (sortedAsc.length === 0) return NaN;
  const pos = (sortedAsc.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sortedAsc[lo] + (sortedAsc[hi] - sortedAsc[lo]) * (pos - lo);
}

export function round(x: Num, d = 4): Num {
  if (!isNum(x)) return null;
  const f = Math.pow(10, d);
  return Math.round(x * f) / f;
}
