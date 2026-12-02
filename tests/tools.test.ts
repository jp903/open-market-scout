// SPDX-License-Identifier: AGPL-3.0-only
import { describe, it, expect } from "vitest";
import { market_snapshot, compare_metros, rank_metros, metro_history, explain_metric, data_sources } from "../src/tools.js";

describe("free tools envelope", () => {
  it("every output has assumptions, sources, disclaimer", async () => {
    const outs = [
      await market_snapshot({ metro: "Columbus, OH" }),
      await compare_metros({ metros: ["Dallas", "Austin"] }),
      await rank_metros({ metric: "score", limit: 3 }),
      await metro_history({ metro: "Columbus, OH", series: "zhvi" }),
      await explain_metric({ metric: "overval_income" }),
      await data_sources(),
    ];
    for (const o of outs) {
      expect(o.status).toBe(200);
      expect(Array.isArray(o.assumptions)).toBe(true);
      expect(Array.isArray(o.sources)).toBe(true);
      expect(o.disclaimer.length).toBeGreaterThan(20);
    }
    expect(outs[0].attribution).toContain("Data Provided by Zillow Group");
  });
  it("unknown metro -> 404", async () => { expect((await market_snapshot({ metro: "zzzz nowhere" })).status).toBe(404); });
});
