// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect } from "vitest";
import { pctChange, mean, monthlyPI, monthlyPayment, overvaluation, percentileRanks, composite, quantile } from "../src/core/metrics.js";
import { fitRidge, predictRidge, solve } from "../src/core/ridge.js";
import { buildForecast } from "../src/core/forecast.js";

describe("metrics (hand-checked)", () => {
  it("pctChange", () => {
    expect(pctChange(110, 100)).toBeCloseTo(0.1, 12);
    expect(pctChange(1, 0)).toBeNull();
    expect(pctChange(null, 5)).toBeNull();
  });
  it("mean skips nulls", () => { expect(mean([1, null, 3])).toBe(2); expect(mean([null])).toBeNull(); });
  it("monthlyPI: 100k at 6% for 30y = 599.55", () => { expect(monthlyPI(100000, 6, 30)).toBeCloseTo(599.55, 2); });
  it("monthlyPayment adds tax/ins", () => {
    // value 250000, ltv .8 -> 200000 at 6%: 1199.10 + 250000*.011/12 = 229.17
    expect(monthlyPayment(250000, 6, 0.8, 30, 0.011)).toBeCloseTo(1199.10 + 229.1667, 1);
  });
  it("overvaluation: ratios 1,1,2 -> mean 4/3, latest 2 -> +50%", () => { expect(overvaluation([1, 1, 2])).toBeCloseTo(0.5, 12); });
  it("percentileRanks with ties and nulls", () => {
    expect(percentileRanks([10, 20, null, 30])).toEqual([0, 0.5, null, 1]);
    expect(percentileRanks([5, 5, 9])).toEqual([0.25, 0.25, 1]);
  });
  it("composite requires min present", () => {
    expect(composite([[0, 1], [1, null]], 2)).toEqual([50, null]);
  });
  it("quantile", () => { expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3); expect(quantile([0, 10], 0.25)).toBe(2.5); });
});

describe("ridge", () => {
  it("solve 2x2", () => { const x = solve([[2, 1], [1, 3]], [5, 10]); expect(x[0]).toBeCloseTo(1, 10); expect(x[1]).toBeCloseTo(3, 10); });
  it("recovers a linear signal with tiny lambda", () => {
    const X: number[][] = [], y: number[] = [];
    for (let i = 0; i < 50; i++) { const a = i % 7, b = (i * 3) % 5; X.push([a, b]); y.push(2 * a - b + 1); }
    const m = fitRidge(X, y, 1e-9);
    expect(predictRidge(m, [3, 2])).toBeCloseTo(5, 6);
  });
});

describe("forecast panel", () => {
  it("runs on a synthetic panel and reports baseline comparison", () => {
    const metros = [];
    for (let k = 0; k < 12; k++) {
      const hpi = new Map<number, number>(), income = new Map<number, number>(), unemp = new Map<number, number>();
      let v = 100;
      for (let t = 2000 * 4; t < 2018 * 4; t++) { v *= 1 + 0.01 + 0.004 * Math.sin(t / 5 + k); hpi.set(t, v); unemp.set(t, 5 + Math.sin(t / 9)); }
      for (let y = 1990; y <= 2018; y++) income.set(y, 30000 * Math.pow(1.03, y - 1990) * (1 + k * 0.01));
      metros.push({ cbsa: String(10000 + k), pop: k < 6 ? 2_000_000 : 300_000, hpi, income, unemp });
    }
    const pmms = new Map<number, number>();
    for (let t = 1995 * 4; t < 2018 * 4; t++) pmms.set(t, 6 + Math.cos(t / 11));
    const { backtest, forecasts } = buildForecast({ metros, pmms });
    expect(backtest.n_obs).toBeGreaterThan(100);
    expect(typeof backtest.model_beats_naive).toBe("boolean");
    expect(forecasts.length).toBe(12);
    for (const f of forecasts) expect(f.low_80_pct).toBeLessThanOrEqual(f.high_80_pct);
  });
});
