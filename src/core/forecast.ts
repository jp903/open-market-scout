// SPDX-License-Identifier: AGPL-3.0-only
// 12-month (4-quarter) house-price model from U.S.-government inputs (FHFA HPI, BEA income, BLS LAUS) + Freddie Mac PMMS.
import { fitRidge, predictRidge, correlation } from "./ridge.js";
import { quantile } from "./metrics.js";

export interface MetroInput {
  cbsa: string;
  pop: number | null;
  hpi: Map<number, number>; // t = year*4 + (q-1)
  income: Map<number, number>; // year -> per-capita personal income
  unemp: Map<number, number>; // t -> quarterly mean unemployment rate (%)
}
export interface ForecastInputs { metros: MetroInput[]; pmms: Map<number, number>; lambda?: number; firstTestYear?: number; }

export const FEATURES = ["growth_4q", "growth_12q_annualized", "income_overvaluation", "unemployment_change_1y", "mortgage_rate_change_1y"];

interface Row { cbsa: string; t: number; x: number[]; y: number | null; naive: number; big: boolean; }

function features(m: MetroInput, t: number, pmms: Map<number, number>): number[] | null {
  const v = m.hpi.get(t), v4 = m.hpi.get(t - 4), v12 = m.hpi.get(t - 12);
  if (!v || !v4 || !v12) return null;
  const year = Math.floor(t / 4);
  const inc = m.income.get(year - 2); // BEA publishes with ~1.5y lag; use year-2 so no look-ahead
  if (!inc) return null;
  // expanding mean of index/income ratio over history up to t
  let s = 0, n = 0;
  for (let u = t; u >= t - 160; u--) {
    const h = m.hpi.get(u);
    const i = m.income.get(Math.floor(u / 4) - 2);
    if (h && i) { s += h / i; n++; }
  }
  if (n < 12) return null;
  const ov = v / inc / (s / n) - 1;
  const u0 = m.unemp.get(t), u4 = m.unemp.get(t - 4);
  const r0 = pmms.get(t), r4 = pmms.get(t - 4);
  if (u0 === undefined || u4 === undefined || r0 === undefined || r4 === undefined) return null;
  return [Math.log(v / v4), Math.log(v / v12) / 3, ov, u0 - u4, r0 - r4];
}

export interface BucketStats { n: number; q10: number; q90: number; }
export interface Backtest {
  test_years: [number, number];
  n_obs: number;
  model: { mae: number; rmse: number; corr: number | null; sign_hit_rate: number };
  naive_trailing_4q: { mae: number; rmse: number; corr: number | null; sign_hit_rate: number };
  model_beats_naive: boolean;
  by_year: { year: number; n: number; model_mae: number; naive_mae: number }[];
  residual_quantiles: Record<string, BucketStats>;
  features: string[];
  lambda: number;
}
export interface MetroForecast {
  cbsa: string; origin: string; horizon: string; bucket: string;
  forecast_pct: number; low_80_pct: number; high_80_pct: number; naive_pct: number;
}

function stats(pred: number[], act: number[]) {
  const n = pred.length;
  let ae = 0, se = 0, hit = 0;
  for (let i = 0; i < n; i++) { ae += Math.abs(pred[i] - act[i]); se += (pred[i] - act[i]) ** 2; if ((pred[i] > 0) === (act[i] > 0)) hit++; }
  return { mae: ae / n, rmse: Math.sqrt(se / n), corr: correlation(pred, act), sign_hit_rate: hit / n };
}

export function buildForecast(inp: ForecastInputs): { backtest: Backtest; forecasts: MetroForecast[] } {
  const lambda = inp.lambda ?? 10;
  const firstTest = inp.firstTestYear ?? 2012;
  const rows: Row[] = [];
  const latest: Row[] = [];
  for (const m of inp.metros) {
    const ts = [...m.hpi.keys()].sort((a, b) => a - b);
    const lastT = ts[ts.length - 1];
    for (const t of ts) {
      const x = features(m, t, inp.pmms);
      if (!x) continue;
      const vf = m.hpi.get(t + 4);
      const row: Row = { cbsa: m.cbsa, t, x, y: vf ? Math.log(vf / m.hpi.get(t)!) : null, naive: x[0], big: (m.pop ?? 0) >= 1_000_000 };
      if (row.y !== null) rows.push(row);
      else if (t === lastT) latest.push(row);
    }
  }
  if (rows.length === 0) throw new Error("no usable panel rows");
  const lastYear = Math.max(...rows.map((r) => Math.floor(r.t / 4)));
  const P: number[] = [], A: number[] = [], N: number[] = [], B: boolean[] = [];
  const byYear: Backtest["by_year"] = [];
  for (let Y = firstTest; Y <= lastYear; Y++) {
    const train = rows.filter((r) => r.t + 4 < Y * 4); // target realized before year Y begins
    const test = rows.filter((r) => Math.floor(r.t / 4) === Y);
    if (train.length < 200 || test.length === 0) continue;
    const model = fitRidge(train.map((r) => r.x), train.map((r) => r.y!), lambda);
    const p = test.map((r) => predictRidge(model, r.x));
    test.forEach((r, i) => { P.push(p[i]); A.push(r.y!); N.push(r.naive); B.push(r.big); });
    const ae = (a: number[], b: number[]) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
    byYear.push({ year: Y, n: test.length, model_mae: ae(p, test.map((r) => r.y!)), naive_mae: ae(test.map((r) => r.naive), test.map((r) => r.y!)) });
  }
  const model = stats(P, A), naive = stats(N, A);
  const bucketRes: Record<string, number[]> = { large: [], other: [] };
  P.forEach((p, i) => bucketRes[B[i] ? "large" : "other"].push(A[i] - p));
  const rq: Record<string, BucketStats> = {};
  for (const k of Object.keys(bucketRes)) {
    const s = bucketRes[k].sort((a, b) => a - b);
    rq[k] = { n: s.length, q10: quantile(s, 0.1), q90: quantile(s, 0.9) };
  }
  const full = fitRidge(rows.map((r) => r.x), rows.map((r) => r.y!), lambda);
  const forecasts: MetroForecast[] = latest.map((r) => {
    const p = predictRidge(full, r.x);
    const bk = r.big ? "large" : "other";
    const q = rq[bk];
    const qs = (t: number) => `${Math.floor(t / 4)}Q${(t % 4) + 1}`;
    return {
      cbsa: r.cbsa, origin: qs(r.t), horizon: "next 4 quarters", bucket: bk,
      forecast_pct: Math.exp(p) - 1, low_80_pct: Math.exp(p + q.q10) - 1, high_80_pct: Math.exp(p + q.q90) - 1, naive_pct: Math.exp(r.naive) - 1,
    };
  });
  return {
    backtest: {
      test_years: [firstTest, lastYear], n_obs: P.length, model, naive_trailing_4q: naive,
      model_beats_naive: model.mae < naive.mae, by_year: byYear, residual_quantiles: rq, features: FEATURES, lambda,
    },
    forecasts,
  };
}
