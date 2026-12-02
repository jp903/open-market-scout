// SPDX-License-Identifier: AGPL-3.0-only
// CHECK-SITE: loads the data files that site/index.html needs; asserts >=300 metros and no NaN.
import { existsSync, readdirSync } from "node:fs";
import { read, finish } from "./lib.js";
import { PAYMENT_LINK } from "../src/config.js";

const problems: string[] = [];
const html = read("site/index.html");
for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
  const p = m[1];
  if (/^(https?:|mailto:)/.test(p) || p.includes("?")) continue;
  if (!existsSync(`site/${p}`)) problems.push(`index.html references missing ${p}`);
}
if (/<script[^>]+src="https?:/i.test(html)) problems.push("external script in index.html");
if (!existsSync("site/data/metros.json")) problems.push("site/data/metros.json missing");
else {
  const d = JSON.parse(read("site/data/metros.json"));
  if (d.metros.length < 300) problems.push(`only ${d.metros.length} metros`);
  const bad = (v: unknown): boolean => (typeof v === "number" && !Number.isFinite(v)) || v === "NaN" || (Array.isArray(v) ? v.some(bad) : v !== null && typeof v === "object" ? Object.values(v as object).some(bad) : false);
  d.metros.forEach((m: any) => { if (bad(m)) problems.push(`NaN/Infinity in ${m.cbsa}`); });
  const withSeries = d.metros.filter((m: any) => !existsSync(`site/data/series/${m.cbsa}.json`)).length;
  if (withSeries) problems.push(`${withSeries} metros lack a series file`);
  for (const f of readdirSync("site/data/series")) if (/NaN|Infinity|undefined/.test(read(`site/data/series/${f}`))) problems.push(`NaN in series/${f}`);
}
if (!read("site/config.js").includes(PAYMENT_LINK)) problems.push("site/config.js does not match src/config.ts PAYMENT_LINK");
finish("CHECK-SITE", problems);
