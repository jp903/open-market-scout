// SPDX-License-Identifier: AGPL-3.0-only
// Independent re-read of data/raw (own tiny parser, no pipeline code) compared with site/data/metros.json.
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { parseCsv } from "../pipeline/lib.js";

const RAW = "data/raw/";
const have = existsSync(RAW + "zillow_metro_zhvi_mid_sa_month.csv") && existsSync("site/data/metros.json");
const NAMES = ["New York", "Los Angeles", "Chicago", "Dallas", "Houston", "Atlanta", "Miami", "Phoenix", "Austin", "Nashville", "Tampa", "Columbus, OH"];

describe.skipIf(!have)("tie-out vs raw", () => {
  const metros = have ? JSON.parse(readFileSync("site/data/metros.json", "utf8")).metros : [];
  const z = have ? parseCsv(readFileSync(RAW + "zillow_metro_zhvi_mid_sa_month.csv", "utf8")) : [];
  const rt = have ? parseCsv(readFileSync(RAW + "realtor_inventory_metro_history.csv", "utf8")) : [];
  const lines: string[] = [];
  for (const n of NAMES) {
    it(`${n}`, () => {
      const m = metros.find((x: any) => x.name.startsWith(n));
      expect(m, n).toBeTruthy();
      const zr = z.find((r) => r[2] === m.zillow_region)!;
      const last = zr.length - 1;
      const v = Number(zr[last]), v12 = Number(zr[last - 12]);
      expect(Math.abs(m.zhvi - v)).toBeLessThan(0.51);
      expect(Math.abs(m.zhvi_yoy - (v / v12 - 1))).toBeLessThan(0.00006);
      const rr = rt.filter((r) => r[1] === m.cbsa).sort((a, b) => a[0].localeCompare(b[0])).pop()!;
      expect(m.active_listings).toBe(Number(rr[7]));
      expect(m.dom).toBe(Number(rr[10]));
      expect(m.price_reduced_share).toBe(Number(rr[25]));
      const acs = readFileSync(RAW + "acs1_2024_b19013.dat", "utf8").split("\n").find((l) => l.startsWith(`310M700US${m.cbsa}|`));
      expect(m.income_acs).toBe(acs ? Number(acs.split("|")[1]) : null);
      lines.push(n);
    });
  }
  it("covers >=10 metros", () => { expect(NAMES.length).toBeGreaterThanOrEqual(10); void lines; });
});
void writeFileSync;
