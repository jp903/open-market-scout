// SPDX-License-Identifier: AGPL-3.0-only
// CHECK-LICENSE: raw data not tracked, attributions on every page/JSON, no Zillow/Realtor-sourced fields in paid responses.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { read, finish } from "./lib.js";
import { SOURCE_LICENSE } from "../src/config.js";

const problems: string[] = [];

// 1. raw data not tracked
if (!/^data\/raw\/?$/m.test(read(".gitignore"))) problems.push(".gitignore must ignore data/raw/");
if (!/^data\/paid\/?$/m.test(read(".gitignore"))) problems.push(".gitignore must ignore data/paid/");
if (existsSync(".git")) {
  const t = execFileSync("git", ["ls-files", "data/raw", "data/paid"]).toString().trim();
  if (t) problems.push("tracked files under data/raw or data/paid");
}

// 2. attributions on every site page
const PAGE_REQ = ["Data Provided by Zillow Group", "Realtor.com® Economic Research", "https://www.realtor.com/research/data/"];
for (const f of readdirSync("site").filter((x) => x.endsWith(".html"))) {
  const t = read(`site/${f}`);
  for (const r of PAGE_REQ) if (!t.includes(r)) problems.push(`site/${f} lacks "${r}"`);
  if (!t.includes("Test mode, no real charges yet")) problems.push(`site/${f} lacks the test-mode label`);
  if (/<img[^>]+zillow/i.test(t)) problems.push(`site/${f} shows a Zillow logo image`);
}

for (const f of ["README.md", "llms.txt"]) if (!read(f).includes("Test mode, no real charges yet")) problems.push(`${f} lacks the test-mode label`);

// 3. attribution in every JSON that carries Zillow/Realtor-derived figures
const metros = JSON.parse(read("site/data/metros.json"));
if (!String(metros.meta.attribution).includes("Data Provided by Zillow Group") || !String(metros.meta.attribution).includes("https://www.realtor.com/research/data/")) problems.push("metros.json meta.attribution incomplete");
const src = JSON.parse(read("site/data/sources.json"));
if (!String(src.attribution).includes("Data Provided by Zillow Group")) problems.push("sources.json attribution missing");
for (const f of readdirSync("site/data/series")) {
  const s = JSON.parse(read(`site/data/series/${f}`));
  if (!String(s.attribution).includes("Data Provided by Zillow Group") || !String(s.attribution).includes("realtor.com/research/data")) { problems.push(`series/${f} attribution incomplete`); break; }
}

// 4. paid schema: no zillow/realtor-sourced fields
const free = new Set(Object.values(SOURCE_LICENSE).filter((s) => s.tier === "free").map((s) => s.id));
const FORBIDDEN_NAME = /zillow|realtor|zhvi|zori|listing|inventory|days_on_market|\bdom\b|price_reduced|price_cut|payment|^score$/i;
const fieldSources: Record<string, string[]> = metros.meta.field_sources;
const paidPath = "data/paid/forecast.json";
if (!existsSync(paidPath)) problems.push("data/paid/forecast.json missing (run npm run pipeline)");
else {
  const paid = JSON.parse(read(paidPath));
  const keys = new Set<string>();
  for (const row of [...paid.forecasts, ...paid.gov_fields]) Object.keys(row).forEach((k) => keys.add(k));
  for (const k of keys) {
    if (FORBIDDEN_NAME.test(k)) problems.push(`paid field "${k}" has a forbidden name`);
    if ((fieldSources[k] ?? []).some((id) => free.has(id))) problems.push(`paid field "${k}" is derived from a free-tier-only source`);
  }
  const meta = JSON.stringify(paid.meta);
  if (/zillow|realtor/i.test(meta)) problems.push("paid meta mentions Zillow/Realtor");
}
// 5. npm pack contents (dry run): required present, private/raw/work files absent
try {
  const pack = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  const paths: string[] = pack[0].files.map((f: { path: string }) => f.path);
  for (const need of ["dist/src/mcp.js", "dist/src/cli.js", "site/data/metros.json", "README.md", "LICENSE", "server.json", "llms.txt"]) if (!paths.includes(need)) problems.push(`npm pack lacks ${need}`);
  for (const p of paths) if (/^(data\/raw|data\/paid|private|work|research|review)(\/|$)/.test(p)) problems.push(`npm pack includes ${p}`);
} catch (e) { problems.push("npm pack --dry-run failed: " + (e as Error).message.split("\n")[0]); }

finish("CHECK-LICENSE", problems);
