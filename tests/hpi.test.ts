// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect } from "vitest";
import { divisionWeightedHpi } from "../src/core/hpi.js";

const q = (y: number, k: number) => y * 4 + k - 1;

describe("divisionWeightedHpi", () => {
  it("chain-links population-weighted growth with base 100 at the first common quarter", () => {
    const a = new Map([[q(1995, 1), 100], [q(1995, 2), 110], [q(1995, 3), 121]]);
    const b = new Map([[q(1995, 1), 50], [q(1995, 2), 50], [q(1995, 3), 55]]);
    const out = divisionWeightedHpi([{ weight: 3, hpi: a }, { weight: 1, hpi: b }])!;
    expect(out.get(q(1995, 1))).toBe(100);
    expect(out.get(q(1995, 2))).toBeCloseTo(100 * (1 + 0.75 * 0.1 + 0.25 * 0), 10); // 107.5
    expect(out.get(q(1995, 3))).toBeCloseTo(107.5 * (1 + 0.75 * 0.1 + 0.25 * 0.1), 10); // 118.25
  });
  it("starts at the first quarter all divisions share and stops at the first gap", () => {
    const a = new Map([[q(1995, 1), 1], [q(1995, 2), 2], [q(1995, 4), 4]]);
    const b = new Map([[q(1995, 2), 1], [q(1995, 3), 1], [q(1995, 4), 1]]);
    const out = divisionWeightedHpi([{ weight: 1, hpi: a }, { weight: 1, hpi: b }])!;
    expect(out.get(q(1995, 2))).toBe(100);
    expect(out.has(q(1995, 3))).toBe(false); // a has no 1995Q3
  });
  it("returns null with no weights or no common quarter", () => {
    expect(divisionWeightedHpi([])).toBeNull();
    expect(divisionWeightedHpi([{ weight: 1, hpi: new Map([[q(1995, 1), 1]]) }, { weight: 1, hpi: new Map([[q(1996, 1), 1]]) }])).toBeNull();
  });
});
