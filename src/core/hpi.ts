// SPDX-License-Identifier: AGPL-3.0-only
// Pure function: CBSA-level HPI from metropolitan-division indexes (FHFA publishes divisions for the largest CBSAs).

export interface DivisionInput { weight: number; hpi: Map<number, number> } // hpi keyed by quarter index (year*4 + q-1)

/**
 * Chain-linked, population-weighted growth of division indexes.
 * Base = 100 at `startQ` (the later of `minStartQ` and the first quarter where every division has a value).
 * For each later quarter t (all divisions present at t-1 and t): I(t) = I(t-1) * (1 + sum_i w_i * (h_i(t)/h_i(t-1) - 1)),
 * with w_i = division population / sum of division populations. The series stops at the first quarter any division lacks a value.
 * Returns null if there are no weights or no common quarter.
 */
export function divisionWeightedHpi(divs: DivisionInput[], minStartQ = 1995 * 4): Map<number, number> | null {
  const total = divs.reduce((a, d) => a + d.weight, 0);
  if (divs.length === 0 || !(total > 0)) return null;
  const w = divs.map((d) => d.weight / total);
  const all = [...divs[0].hpi.keys()].filter((t) => t >= minStartQ && divs.every((d) => d.hpi.has(t))).sort((a, b) => a - b);
  if (all.length === 0) return null;
  const start = all[0];
  const out = new Map<number, number>([[start, 100]]);
  let prev = 100;
  for (let t = start + 1; divs.every((d) => d.hpi.has(t) && d.hpi.has(t - 1)); t++) {
    let g = 0;
    divs.forEach((d, i) => { g += w[i] * (d.hpi.get(t)! / d.hpi.get(t - 1)! - 1); });
    prev = prev * (1 + g);
    out.set(t, prev);
  }
  return out;
}
