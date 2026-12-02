// SPDX-License-Identifier: AGPL-3.0-only
// Pipeline: download raw public files (if missing or --download) -> site/data/*.json, data/manifest.json, data/paid/forecast.json.
import { divisionWeightedHpi } from "../src/core/hpi.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseCsv, num, sha256File, download, fileDate, fileExists, unzipText, readXlsx } from "./lib.js";
import { pctChange, mean, monthlyPayment, overvaluation, percentileRanks, composite, round, isNum, type Num } from "../src/core/metrics.js";
import { buildForecast, type MetroInput } from "../src/core/forecast.js";
import { ATTR_FOOTER, ATTR_REALTOR, ATTR_ZILLOW, DISCLAIMER, LTV, REALTOR_URL, SOURCE_LICENSE, TAX_INS_RATE, TERM_YEARS, VERSION } from "../src/config.js";

const ROOT = process.cwd();
const RAW = join(ROOT, "data/raw");
const OUT = join(ROOT, "site/data");
const forceDownload = process.argv.includes("--download");

interface RawSpec { file: string; url: string; source: string; license: string; }
const Z = "https://files.zillowstatic.com/research/public_csvs";
const RAW_FILES: RawSpec[] = [
  { file: "zillow_metro_zhvi_mid_sa_month.csv", url: `${Z}/zhvi/Metro_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv`, source: "zillow", license: SOURCE_LICENSE.zillow.license },
  { file: "zillow_metro_zhvi_sfr_month.csv", url: `${Z}/zhvi/Metro_zhvi_uc_sfr_tier_0.33_0.67_sm_sa_month.csv`, source: "zillow", license: SOURCE_LICENSE.zillow.license },
  { file: "zillow_metro_zori_month.csv", url: `${Z}/zori/Metro_zori_uc_sfrcondomfr_sm_month.csv`, source: "zillow", license: SOURCE_LICENSE.zillow.license },
  { file: "realtor_inventory_metro_history.csv", url: "https://econdata.s3-us-west-2.amazonaws.com/Reports/Core/RDC_Inventory_Core_Metrics_Metro_History.csv", source: "realtor", license: SOURCE_LICENSE.realtor.license },
  { file: "fhfa_hpi_at_metro.csv", url: "https://www.fhfa.gov/hpi/download/quarterly_datasets/hpi_at_metro.csv", source: "fhfa", license: SOURCE_LICENSE.fhfa.license },
  { file: "fred_mortgage30us.csv", url: "https://fred.stlouisfed.org/graph/fredgraph.csv?id=MORTGAGE30US", source: "pmms", license: SOURCE_LICENSE.pmms.license },
  { file: "census_cbsa_est2024_alldata.csv", url: "https://www2.census.gov/programs-surveys/popest/datasets/2020-2024/metro/totals/cbsa-est2024-alldata.csv", source: "census_pop", license: SOURCE_LICENSE.census_pop.license },
  { file: "bls_la_data_60_metro.txt", url: "https://download.bls.gov/pub/time.series/la/la.data.60.Metro", source: "bls", license: SOURCE_LICENSE.bls.license },
  { file: "bls_la_area.txt", url: "https://download.bls.gov/pub/time.series/la/la.area", source: "bls", license: SOURCE_LICENSE.bls.license },
  { file: "bea_cainc1.zip", url: "https://apps.bea.gov/regional/zip/CAINC1.zip", source: "bea", license: SOURCE_LICENSE.bea.license },
  { file: "census_cbsa_delineation_2023.xlsx", url: "https://www2.census.gov/programs-surveys/metro-micro/geographies/reference-files/2023/delineation-files/list1_2023.xlsx", source: "delineation", license: SOURCE_LICENSE.delineation.license },
  ...[2021, 2022, 2023, 2024].map((y) => ({ file: `acs1_${y}_b19013.dat`, url: `https://www2.census.gov/programs-surveys/acs/summary_file/${y}/table-based-SF/data/1YRData/acsdt1y${y}-b19013.dat`, source: "acs", license: SOURCE_LICENSE.acs.license })),
];

const notes: string[] = [];
const ymShift = (ym: string, months: number): string => {
  const [y, m] = ym.split("-").map(Number);
  const k = y * 12 + (m - 1) + months;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}`;
};
const maxKey = <T>(m: Map<string, T>): string | null => { let b: string | null = null; for (const k of m.keys()) if (b === null || k > b) b = k; return b; };

async function ensureRaw() {
  for (const r of RAW_FILES) {
    const p = join(RAW, r.file);
    if (forceDownload || !fileExists(p)) {
      try { await download(r.url, p); console.log("downloaded", r.file); }
      catch (e) { notes.push(`download failed for ${r.file}: ${(e as Error).message}`); console.error("FAILED", r.file); }
    }
  }
}

// ---------- loaders ----------
interface Cbsa { code: string; title: string; type: "metro" | "micro"; states: string[]; counties: string[]; }
function loadDelineation(): { cbsas: Map<string, Cbsa>; countyByName: Map<string, string> } {
  const rows = readXlsx(join(RAW, "census_cbsa_delineation_2023.xlsx"));
  const cbsas = new Map<string, Cbsa>();
  const countyByName = new Map<string, string>();
  for (const r of rows) {
    if (!/^\d{5}$/.test(r[0] ?? "")) continue;
    const code = r[0];
    const key = `${r[9]}${r[10]}`;
    let c = cbsas.get(code);
    if (!c) { c = { code, title: r[3], type: /^Metro/.test(r[4]) ? "metro" : "micro", states: (r[3].split(", ").pop() ?? "").split("-"), counties: [] }; cbsas.set(code, c); }
    if (!c.counties.includes(key)) c.counties.push(key);
    countyByName.set(`${r[9]}|${r[7].toLowerCase()}`, key);
  }
  return { cbsas, countyByName };
}

function loadBea(cbsas: Map<string, Cbsa>, countyByName: Map<string, string>): Map<string, Map<number, number>> {
  const text = unzipText(join(RAW, "bea_cainc1.zip"), "CAINC1__ALL_AREAS_1969_2024.csv");
  const rows = parseCsv(text);
  const hdr = rows[0].map((s) => s.trim());
  const y0 = hdr.indexOf("1969");
  const years = hdr.slice(y0).map(Number);
  const pi = new Map<string, Num[]>(), pc = new Map<string, Num[]>();
  const members = new Map<string, string[] | null>();
  for (const r of rows.slice(1)) {
    if (r.length < y0 + 1) continue;
    const id = r[0].trim().replace(/"/g, "");
    const line = r[4].trim();
    if (line !== "1" && line !== "3") continue;
    const vals = r.slice(y0).map((s) => num(s.replace(/\*/g, "")));
    (line === "1" ? pi : pc).set(id, vals);
    if (!members.has(id)) {
      const name = r[1].trim();
      if (!name.includes("+")) members.set(id, [id]);
      else {
        const st = id.slice(0, 2);
        const toks = name.replace(/,\s*[A-Z]{2}\*?$/, "").split(/\s*\+\s*|,\s*/);
        const keys = toks.map((t, i) => {
          const low = t.toLowerCase().replace(/ city$/, "");
          if (st === "51") return countyByName.get(`${st}|${i === 0 ? low + " county" : low + " city"}`);
          return countyByName.get(`${st}|${low} county`);
        });
        members.set(id, keys.every(Boolean) ? (keys as string[]) : null);
      }
    }
  }
  const keyToUnit = new Map<string, string>();
  for (const [id, mem] of members) if (mem) for (const k of mem) keyToUnit.set(k, id);
  const out = new Map<string, Map<number, number>>();
  for (const [code, c] of cbsas) {
    const units = new Set<string>();
    let ok = true;
    for (const k of c.counties) { const u = keyToUnit.get(k); if (!u) { ok = false; break; } units.add(u); }
    if (!ok) continue;
    for (const u of units) if (!members.get(u)!.every((k) => c.counties.includes(k))) ok = false;
    if (!ok) continue;
    const ser = new Map<number, number>();
    years.forEach((y, yi) => {
      let spi = 0, spop = 0, good = true;
      for (const u of units) {
        const a = pi.get(u)?.[yi], b = pc.get(u)?.[yi];
        if (!isNum(a) || !isNum(b) || b <= 0) { good = false; break; }
        spi += a * 1000; spop += (a * 1000) / b;
      }
      if (good && spop > 0) ser.set(y, spi / spop);
    });
    if (ser.size) out.set(code, ser);
  }
  return out;
}

function loadZillow(file: string): { regions: Map<string, { state: string; vals: Map<string, number> }>; latest: string } {
  const rows = parseCsv(readFileSync(join(RAW, file), "utf8"));
  const h = rows[0];
  const regions = new Map<string, { state: string; vals: Map<string, number> }>();
  let latest = "";
  for (const r of rows.slice(1)) {
    if (r[3] !== "msa") continue;
    const vals = new Map<string, number>();
    for (let i = 5; i < h.length; i++) { const v = num(r[i]); if (v !== null) { const ym = h[i].slice(0, 7); vals.set(ym, v); if (ym > latest) latest = ym; } }
    regions.set(r[2], { state: r[4], vals });
  }
  return { regions, latest };
}

function buildCrosswalk(zNames: Map<string, string>, cbsas: Map<string, Cbsa>) {
  const matched: Record<string, { cbsa: string; cbsa_title: string; rule: string }> = {};
  const unmatched: { region: string; reason: string }[] = [];
  const used = new Map<string, string>();
  for (const [region, state] of zNames) {
    const city = region.split(", ")[0];
    const cands = [...cbsas.values()].filter((c) => {
      const cityPart = c.title.split(", ")[0].split("/")[0];
      return c.states.includes(state) && (cityPart === city || cityPart.startsWith(city + "-"));
    });
    let pick: Cbsa | undefined;
    let rule = "";
    if (cands.length === 1) { pick = cands[0]; rule = "unique first-principal-city + state"; }
    else if (cands.length > 1) {
      const exact = cands.filter((c) => c.title.split(", ")[0].split("/")[0] === city || c.title.split(", ")[0].split("-")[0] === city);
      if (exact.length === 1) { pick = exact[0]; rule = "first principal city exact + state"; }
    }
    if (!pick) { unmatched.push({ region, reason: cands.length === 0 ? "no CBSA title with this first city and state" : `ambiguous: ${cands.map((c) => c.code).join(",")}` }); continue; }
    if (used.has(pick.code)) { unmatched.push({ region, reason: `CBSA ${pick.code} already matched to ${used.get(pick.code)}` }); continue; }
    used.set(pick.code, region);
    matched[region] = { cbsa: pick.code, cbsa_title: pick.title, rule };
  }
  return { matched, unmatched };
}

interface RtRow { active: Num; dom: Num; prs: Num; price: Num }
function loadRealtor(): Map<string, { title: string; m: Map<string, RtRow> }> {
  const rows = parseCsv(readFileSync(join(RAW, "realtor_inventory_metro_history.csv"), "utf8"));
  const h = rows[0];
  const ix = (n: string) => h.indexOf(n);
  const iM = ix("month_date_yyyymm"), iC = ix("cbsa_code"), iT = ix("cbsa_title"), iA = ix("active_listing_count"), iD = ix("median_days_on_market"), iP = ix("price_reduced_share"), iL = ix("median_listing_price");
  const out = new Map<string, { title: string; m: Map<string, RtRow> }>();
  for (const r of rows.slice(1)) {
    const code = r[iC]?.trim();
    if (!code || !/^\d{5}$/.test(code) || !r[iM]) continue;
    const ym = `${r[iM].slice(0, 4)}-${r[iM].slice(4, 6)}`;
    let e = out.get(code);
    if (!e) { e = { title: r[iT], m: new Map() }; out.set(code, e); }
    e.m.set(ym, { active: num(r[iA]), dom: num(r[iD]), prs: num(r[iP]), price: num(r[iL]) });
  }
  return out;
}

function loadFhfa(): Map<string, Map<number, number>> {
  const out = new Map<string, Map<number, number>>();
  for (const r of parseCsv(readFileSync(join(RAW, "fhfa_hpi_at_metro.csv"), "utf8"))) {
    if (r.length < 5) continue;
    const v = num(r[4]);
    if (v === null) continue;
    let m = out.get(r[1]); if (!m) { m = new Map(); out.set(r[1], m); }
    m.set(Number(r[2]) * 4 + Number(r[3]) - 1, v);
  }
  return out;
}

function loadPmms() {
  const rows = parseCsv(readFileSync(join(RAW, "fred_mortgage30us.csv"), "utf8")).slice(1).filter((r) => num(r[1]) !== null);
  const q = new Map<number, number[]>();
  for (const r of rows) { const [y, m] = r[0].split("-").map(Number); const t = y * 4 + Math.floor((m - 1) / 3); (q.get(t) ?? q.set(t, []).get(t)!).push(Number(r[1])); }
  const quarterly = new Map<number, number>();
  for (const [t, v] of q) if (v.length >= 10) quarterly.set(t, v.reduce((a, b) => a + b, 0) / v.length);
  const last = rows[rows.length - 1];
  const target = `${Number(last[0].slice(0, 4)) - 1}${last[0].slice(4)}`;
  const prior = rows.filter((r) => r[0] <= target).pop()!;
  return { quarterly, latest: { date: last[0], value: Number(last[1]) }, yearAgo: { date: prior[0], value: Number(prior[1]) } };
}

/** Metropolitan-division populations (Census 2024 estimates) per parent CBSA, used as weights for division-weighted HPI. */
function loadDivisions(): Map<string, { mdiv: string; pop2024: number }[]> {
  const rows = parseCsv(readFileSync(join(RAW, "census_cbsa_est2024_alldata.csv"), "latin1"));
  const h = rows[0]; const ix = (n: string) => h.indexOf(n);
  const out = new Map<string, { mdiv: string; pop2024: number }[]>();
  for (const r of rows.slice(1)) {
    if (r[ix("LSAD")] !== "Metropolitan Division") continue;
    const pop = num(r[ix("POPESTIMATE2024")]);
    if (!/^\d{5}$/.test(r[0] ?? "") || !/^\d{5}$/.test(r[ix("MDIV")] ?? "") || pop === null) continue;
    (out.get(r[0]) ?? out.set(r[0], []).get(r[0])!).push({ mdiv: r[ix("MDIV")], pop2024: pop });
  }
  return out;
}

function loadPop() {
  const rows = parseCsv(readFileSync(join(RAW, "census_cbsa_est2024_alldata.csv"), "latin1"));
  const h = rows[0]; const ix = (n: string) => h.indexOf(n);
  const out = new Map<string, Record<string, number | null>>();
  for (const r of rows.slice(1)) {
    if (!/^\d{5}$/.test(r[0] ?? "") || r[ix("MDIV")] || r[ix("STCOU")]) continue;
    const g = (n: string) => num(r[ix(n)]);
    out.set(r[0], { base2020: g("ESTIMATESBASE2020"), pop2024: g("POPESTIMATE2024"), dom2024: g("DOMESTICMIG2024"), nat2024: g("NATURALCHG2024"), intl2024: g("INTERNATIONALMIG2024") });
  }
  return out;
}

function loadBls() {
  const text = readFileSync(join(RAW, "bls_la_data_60_metro.txt"), "utf8");
  const sa = new Map<string, Map<string, number>>(), nsa = new Map<string, Map<string, number>>();
  for (const line of text.split("\n")) {
    if (!line.startsWith("LASMT") && !line.startsWith("LAUMT")) continue;
    const p = line.split("\t");
    const id = p[0].trim();
    if (id.slice(-2) !== "03") continue;
    const per = p[2].trim();
    if (per === "M13") continue;
    const v = num(p[3]);
    if (v === null) continue;
    const cbsa = id.slice(7, 12);
    const target = id.startsWith("LASMT") ? sa : nsa;
    let m = target.get(cbsa); if (!m) { m = new Map(); target.set(cbsa, m); }
    m.set(`${p[1].trim()}-${per.slice(1)}`, v);
  }
  const out = new Map<string, { m: Map<string, number>; seasonal: boolean }>();
  for (const [c, m] of sa) out.set(c, { m, seasonal: true });
  for (const [c, m] of nsa) if (!out.has(c)) out.set(c, { m, seasonal: false });
  return out;
}

function loadAcs() {
  const out = new Map<string, Map<number, number>>();
  for (const y of [2021, 2022, 2023, 2024]) {
    for (const line of readFileSync(join(RAW, `acs1_${y}_b19013.dat`), "utf8").split("\n")) {
      const m = /^310M700US(\d{5})\|([^|]*)\|/.exec(line);
      if (!m) continue;
      const v = num(m[2]);
      if (v === null) continue;
      let e = out.get(m[1]); if (!e) { e = new Map(); out.set(m[1], e); }
      e.set(y, v);
    }
  }
  return out;
}

// ---------- main ----------
export const FIELD_SRC: Record<string, string[]> = {
  zhvi: ["zillow"], zhvi_yoy: ["zillow"], zhvi_5y: ["zillow"], zhvi_mom: ["zillow"], zhvi_sfr: ["zillow"], zori: ["zillow"], zori_yoy: ["zillow"],
  income_acs: ["acs"], income_pc_bea: ["bea"], price_to_income: ["zillow", "bea"], overval_income: ["zillow", "bea"], overval_rent: ["zillow"],
  active_listings: ["realtor"], active_yoy: ["realtor"], inventory_vs_2017_19: ["realtor"], dom: ["realtor"], dom_yoy: ["realtor"],
  price_reduced_share: ["realtor"], price_cut_delta: ["realtor"], payment: ["zillow", "acs", "pmms"], payment_to_income: ["zillow", "acs", "pmms"],
  unemployment: ["bls"], unemployment_yoy_change: ["bls"], hpi_latest: ["fhfa"], hpi_yoy: ["fhfa"], hpi_5y: ["fhfa"], hpi_method: ["fhfa", "census_pop"],
  pop: ["census_pop"], pop_growth_4y: ["census_pop"], domestic_mig_rate: ["census_pop"], natural_change_rate: ["census_pop"], income_growth_5y: ["bea"],
  score: ["zillow", "realtor"], growth_score: ["census_pop", "bea", "bls", "fhfa"],
};

async function main() {
  await ensureRaw();
  mkdirSync(join(OUT, "series"), { recursive: true });
  mkdirSync(join(ROOT, "data/paid"), { recursive: true });
  const { cbsas, countyByName } = loadDelineation();
  const bea = loadBea(cbsas, countyByName);
  const zMid = loadZillow("zillow_metro_zhvi_mid_sa_month.csv");
  const zSfr = loadZillow("zillow_metro_zhvi_sfr_month.csv");
  const zOri = loadZillow("zillow_metro_zori_month.csv");
  const { matched, unmatched } = buildCrosswalk(new Map([...zMid.regions].map(([k, v]) => [k, v.state])), cbsas);
  mkdirSync(join(ROOT, "data"), { recursive: true });
  writeFileSync(join(ROOT, "data/crosswalk_zillow_cbsa.json"), JSON.stringify(matched, null, 1));
  writeFileSync(join(ROOT, "data/crosswalk_unmatched.json"), JSON.stringify(unmatched, null, 1));
  const rt = loadRealtor();
  const fhfa = loadFhfa();
  // FHFA publishes divisions (not the CBSA) for the largest metros: build a CBSA-level index from the divisions.
  const hpiMethod = new Map<string, "native" | "division-weighted">();
  for (const c of fhfa.keys()) if (cbsas.has(c)) hpiMethod.set(c, "native");
  const divisionNotes: string[] = [];
  for (const [cbsa, divs] of loadDivisions()) {
    if (fhfa.has(cbsa) || !cbsas.has(cbsa)) continue;
    const inputs = divs.map((d) => ({ weight: d.pop2024, hpi: fhfa.get(d.mdiv) }));
    if (inputs.some((d) => !d.hpi)) { divisionNotes.push(`${cbsa}: skipped, FHFA has no series for ${divs.filter((d) => !fhfa.has(d.mdiv)).map((d) => d.mdiv).join(",")}`); continue; }
    const idx = divisionWeightedHpi(inputs as { weight: number; hpi: Map<number, number> }[]);
    if (!idx) { divisionNotes.push(`${cbsa}: skipped, no common quarter across divisions`); continue; }
    fhfa.set(cbsa, idx); hpiMethod.set(cbsa, "division-weighted");
  }
  notes.push(`hpi_method division-weighted: ${[...hpiMethod.values()].filter((v) => v === "division-weighted").length} CBSAs where FHFA publishes only metropolitan divisions; CBSA index = chain-linked quarterly growth of the division indexes weighted by Census 2024 division population, base 100 at the first common quarter on or after 1995Q1. ${divisionNotes.join("; ")}`);
  const pm = loadPmms();
  const pop = loadPop();
  const bls = loadBls();
  const acs = loadAcs();

  const zRegionByCbsa = new Map<string, string>();
  for (const [reg, m] of Object.entries(matched)) zRegionByCbsa.set(m.cbsa, reg);
  const codes = [...new Set([...zRegionByCbsa.keys(), ...[...rt.keys()].filter((c) => cbsas.has(c))])].sort();
  const rate = pm.latest.value;

  interface Row extends Record<string, unknown> { cbsa: string }
  const rows: Row[] = [];
  const seriesOut = new Map<string, unknown>();
  for (const code of codes) {
    const c = cbsas.get(code)!;
    const zr = zRegionByCbsa.get(code);
    const zm = zr ? zMid.regions.get(zr)!.vals : new Map<string, number>();
    const zs = zr ? zSfr.regions.get(zr)?.vals ?? new Map() : new Map<string, number>();
    const zo = zr ? zOri.regions.get(zr)?.vals ?? new Map() : new Map<string, number>();
    const r = rt.get(code)?.m ?? new Map<string, RtRow>();
    const zLast = maxKey(zm), oLast = maxKey(zo), rLast = maxKey(r);
    const g = (m: Map<string, number>, ym: string | null, back = 0): Num => (ym ? m.get(ymShift(ym, -back)) ?? null : null);
    const zhvi = g(zm, zLast), zori = g(zo, oLast);
    const popr = pop.get(code);
    const incomeAcs = acs.get(code)?.get(2024) ?? null;
    const inc = bea.get(code);
    const incLatestYear = inc ? Math.max(...inc.keys()) : null;
    // annual ratio series (ZHVI annual avg / BEA per-capita income)
    const years: number[] = [], zAvg: Num[] = [], incA: Num[] = [], ratio: Num[] = [];
    for (let y = 2000; y <= 2024; y++) {
      let s = 0, n = 0;
      for (let mth = 1; mth <= 12; mth++) { const v = zm.get(`${y}-${String(mth).padStart(2, "0")}`); if (v !== undefined) { s += v; n++; } }
      const a = n === 12 ? s / 12 : null, i = inc?.get(y) ?? null;
      years.push(y); zAvg.push(a); incA.push(i); ratio.push(isNum(a) && isNum(i) ? a / i : null);
    }
    const ratioOk = isNum(ratio[ratio.length - 1]) && ratio.filter(isNum).length >= 10;
    const overInc = ratioOk ? overvaluation(ratio) : null;
    // rent ratio since 2015
    const rr: Num[] = [];
    for (const [ym, o] of zo) { const v = zm.get(ym); if (v !== undefined) rr.push(v / (o * 12)); }
    const lastBoth = oLast && zm.get(oLast) !== undefined;
    const overRent = lastBoth && rr.length >= 24 ? overvaluation(rr) : null;
    // realtor
    const rn = rLast ? r.get(rLast)! : null;
    const sameMonth = (field: keyof RtRow): Num => {
      if (!rLast) return null;
      const mm = rLast.slice(5);
      const vals = [2017, 2018, 2019].map((y) => r.get(`${y}-${mm}`)?.[field] ?? null);
      return vals.every(isNum) ? mean(vals) : null;
    };
    const invBase = sameMonth("active"), prsBase = sameMonth("prs");
    const rPrev = (field: keyof RtRow): Num => (rLast ? r.get(ymShift(rLast, -12))?.[field] ?? null : null);
    // bls
    const b = bls.get(code);
    const bLast = b ? maxKey(b.m) : null;
    // fhfa
    const hp = fhfa.get(code);
    const hLastT = hp ? Math.max(...hp.keys()) : null;
    const hv = (back: number): Num => (hp && hLastT !== null ? hp.get(hLastT - back) ?? null : null);
    const qs = (t: number) => `${Math.floor(t / 4)}Q${(t % 4) + 1}`;
    const pay = isNum(zhvi) ? monthlyPayment(zhvi, rate, LTV, TERM_YEARS, TAX_INS_RATE) : null;
    const domMig = popr && isNum(popr.dom2024) && isNum(popr.pop2024) ? popr.dom2024 / popr.pop2024 : null;
    const natCh = popr && isNum(popr.nat2024) && isNum(popr.pop2024) ? popr.nat2024 / popr.pop2024 : null;
    const row: Row = {
      cbsa: code, name: c.title, type: c.type, states: c.states, zillow_region: zr ?? null,
      zhvi: round(zhvi, 0), zhvi_yoy: round(pctChange(zhvi, g(zm, zLast, 12))), zhvi_5y: round(pctChange(zhvi, g(zm, zLast, 60))), zhvi_mom: round(pctChange(zhvi, g(zm, zLast, 1))),
      zhvi_sfr: round(g(zs, maxKey(zs)), 0),
      zori: round(zori, 0), zori_yoy: round(pctChange(zori, g(zo, oLast, 12))),
      income_acs: incomeAcs, income_acs_year: incomeAcs !== null ? 2024 : null,
      income_pc_bea: round(inc && incLatestYear ? inc.get(incLatestYear)! : null, 0), income_pc_bea_year: incLatestYear,
      price_to_income: round(ratioOk ? ratio[ratio.length - 1] : null), overval_income: round(overInc), overval_rent: round(overRent),
      active_listings: rn?.active ?? null, active_yoy: round(pctChange(rn?.active, rPrev("active"))),
      inventory_vs_2017_19: round(pctChange(rn?.active, invBase)),
      dom: rn?.dom ?? null, dom_yoy: round(pctChange(rn?.dom, rPrev("dom"))),
      price_reduced_share: rn?.prs ?? null, price_cut_delta: round(isNum(rn?.prs) && isNum(prsBase) ? rn!.prs! - prsBase : null),
      payment: round(pay, 0), payment_to_income: round(isNum(pay) && isNum(incomeAcs) ? pay / (incomeAcs / 12) : null),
      unemployment: b && bLast ? b.m.get(bLast)! : null,
      unemployment_yoy_change: b && bLast && b.m.get(ymShift(bLast, -12)) !== undefined ? round(b.m.get(bLast)! - b.m.get(ymShift(bLast, -12))!, 2) : null,
      hpi_method: hpiMethod.get(code) ?? null, hpi_latest: round(hv(0), 2), hpi_yoy: round(pctChange(hv(0), hv(4))), hpi_5y: round(pctChange(hv(0), hv(20))),
      pop: popr?.pop2024 ?? null, pop_growth_4y: round(popr ? pctChange(popr.pop2024, popr.base2020) : null),
      domestic_mig_rate: round(domMig, 5), natural_change_rate: round(natCh, 5),
      income_growth_5y: round(inc && incLatestYear ? pctChange(inc.get(incLatestYear), inc.get(incLatestYear - 5)) : null),
      score: null, growth_score: null,
      dates: { zhvi: zLast, zori: oLast, inventory: rLast, hpi: hLastT !== null ? qs(hLastT) : null, unemployment: bLast, unemployment_seasonally_adjusted: b ? b.seasonal : null },
    };
    rows.push(row);

    // monthly series 2015+
    const months: string[] = [];
    const endYm = [zLast, rLast, oLast].filter(Boolean).sort().pop() as string | undefined;
    if (endYm) for (let ym = "2015-01"; ym <= endYm; ym = ymShift(ym, 1)) months.push(ym);
    seriesOut.set(code, {
      cbsa: code, name: c.title, months,
      zhvi: months.map((m) => round(zm.get(m) ?? null, 0)), zori: months.map((m) => round(zo.get(m) ?? null, 0)),
      active_listings: months.map((m) => r.get(m)?.active ?? null), median_days_on_market: months.map((m) => r.get(m)?.dom ?? null),
      price_reduced_share: months.map((m) => r.get(m)?.prs ?? null),
      annual: { years, zhvi_avg: zAvg.map((v) => round(v, 0)), income_pc_bea: incA.map((v) => round(v, 0)), price_to_income: ratio.map((v) => round(v)) },
      attribution: `${ATTR_ZILLOW}. ${ATTR_REALTOR} (${REALTOR_URL}). BEA, Freddie Mac PMMS via FRED, FHFA, Census, BLS: U.S. public data.`,
    });
  }

  // scores (percentile ranks across all rows)
  const col = (k: string, sign: 1 | -1): Num[] => percentileRanks(rows.map((r) => (isNum(r[k]) ? sign * (r[k] as number) : null)));
  const sc = composite([col("inventory_vs_2017_19", -1), col("dom_yoy", -1), col("price_cut_delta", -1), col("zhvi_yoy", 1)], 3);
  const gs = composite([col("pop_growth_4y", 1), col("domestic_mig_rate", 1), col("natural_change_rate", 1), col("income_growth_5y", 1), col("unemployment", -1), col("unemployment_yoy_change", -1), col("hpi_5y", 1)], 5);
  rows.forEach((r, i) => { r.score = round(sc[i], 1); r.growth_score = round(gs[i], 1); });

  // manifest
  const vint: Record<string, string> = {
    "zillow_metro_zhvi_mid_sa_month.csv": `through ${zMid.latest}`, "zillow_metro_zhvi_sfr_month.csv": `through ${zSfr.latest}`, "zillow_metro_zori_month.csv": `through ${zOri.latest}`,
    "realtor_inventory_metro_history.csv": `through ${[...rt.values()].map((v) => maxKey(v.m)!).sort().pop()}`, "fred_mortgage30us.csv": `through ${pm.latest.date}`,
    "fhfa_hpi_at_metro.csv": `through ${qs2(Math.max(...[...fhfa.values()].flatMap((m) => [...m.keys()])))}`, "census_cbsa_est2024_alldata.csv": "vintage 2024 (released 2025)",
    "bea_cainc1.zip": "1969-2024", "bls_la_data_60_metro.txt": "through " + [...bls.values()].map((v) => maxKey(v.m)!).sort().pop(), "bls_la_area.txt": "area codes",
    "census_cbsa_delineation_2023.xlsx": "OMB July 2023", "acs1_2021_b19013.dat": "ACS 2021 1-year", "acs1_2022_b19013.dat": "ACS 2022 1-year", "acs1_2023_b19013.dat": "ACS 2023 1-year", "acs1_2024_b19013.dat": "ACS 2024 1-year",
  };
  const manifest = RAW_FILES.map((s) => {
    const p = join(RAW, s.file);
    const ok = fileExists(p);
    return { file: `data/raw/${s.file}`, url: s.url, source: s.source, license: s.license, vintage: vint[s.file] ?? "", retrieved: ok ? fileDate(p) : null, sha256: ok ? sha256File(p) : null };
  });
  writeFileSync(join(ROOT, "data/manifest.json"), JSON.stringify({ generated_by: `open-market-scout pipeline ${VERSION}`, files: manifest, notes }, null, 1));

  const usedSources = [...new Set(Object.values(FIELD_SRC).flat())];
  const sources = usedSources.map((id) => ({ ...SOURCE_LICENSE[id], files: manifest.filter((m) => m.source === id).map((m) => ({ file: m.file.replace("data/raw/", ""), url: m.url, vintage: m.vintage, retrieved: m.retrieved, sha256: m.sha256 })) }));
  const assumptions = [
    `Monthly payment = principal & interest on ${LTV * 100}% of ZHVI at the latest Freddie Mac 30-year rate (${rate}% on ${pm.latest.date}), ${TERM_YEARS}-year term, plus an assumed ${TAX_INS_RATE * 100}%/yr of value for property tax and insurance. These are labeled assumptions, not quotes.`,
    "price_to_income and overval_income use ZHVI annual average ÷ BEA per-capita personal income (county data summed to the CBSA) for 2000-2024; the latest complete year is 2024, so values lag the latest ZHVI month.",
    "overval_income = latest ratio ÷ mean of ratios 2000-2024 minus 1; overval_rent = ZHVI ÷ (ZORI×12) latest ÷ mean since 2015 minus 1. They compare a metro with its own history, not with other metros.",
    "inventory_vs_2017_19 and price_cut_delta compare the latest month with the average of the same calendar month in 2017-2019 (requires all three years).",
    "score (0-100) is the mean percentile rank across metros of: inventory vs 2017-19 (lower = higher score), days-on-market YoY (lower), price-cut delta (lower), ZHVI YoY (higher); 50 = typical. It is a ranking device, not a forecast. Needs at least 3 of 4 inputs.",
    "growth_score is the equal-weight mean percentile rank of: 4-yr population growth, domestic migration rate, natural change rate, 5-yr income growth, unemployment rate (lower), unemployment YoY change (lower), 5-yr FHFA HPI growth. Needs 5 of 7. Building permits and vacancy are not included yet and are never zero-filled.",
    "hpi_method: for CBSAs where FHFA publishes only metropolitan divisions, the CBSA HPI is \"division-weighted\": chain-linked quarterly growth of the division indexes weighted by Census 2024 division population, base 100 at the first common quarter on or after 1995Q1. Its level is not comparable with FHFA CBSA indexes (different base); growth rates are. It is a derived estimate, not an FHFA-published CBSA series.",
    "Missing values are null: a metro without Zillow/Realtor/FHFA/ACS coverage, or where county data could not be matched, has null for the dependent fields.",
  ];
  const meta = {
    version: VERSION, product: "Open Market Scout", n_metros: rows.length,
    mortgage_rate: { source: "Freddie Mac PMMS 30-yr via FRED", latest: pm.latest, year_ago: pm.yearAgo, change_pp: round(pm.latest.value - pm.yearAgo.value, 2) },
    attribution: ATTR_FOOTER, zillow_attribution: ATTR_ZILLOW, realtor_attribution: ATTR_REALTOR, realtor_url: REALTOR_URL,
    field_sources: FIELD_SRC, assumptions, disclaimer: DISCLAIMER,
  };
  writeFileSync(join(OUT, "metros.json"), JSON.stringify({ meta, metros: rows }));
  writeFileSync(join(OUT, "sources.json"), JSON.stringify({ attribution: ATTR_FOOTER, disclaimer: DISCLAIMER, sources, notes: [...notes, `Zillow regions unmatched to a CBSA: ${unmatched.length} (see data/crosswalk_unmatched.json)`] }, null, 1));
  for (const [code, s] of seriesOut) writeFileSync(join(OUT, "series", `${code}.json`), JSON.stringify(s));

  // forecast (gov-only inputs)
  const metrosIn: MetroInput[] = [];
  for (const [code, hp] of fhfa) {
    const inc = bea.get(code), b = bls.get(code);
    if (!cbsas.has(code) || !inc || !b) continue;
    const un = new Map<number, number>();
    const qa = new Map<number, number[]>();
    for (const [ym, v] of b.m) { const [y, m] = ym.split("-").map(Number); const t = y * 4 + Math.floor((m - 1) / 3); (qa.get(t) ?? qa.set(t, []).get(t)!).push(v); }
    for (const [t, v] of qa) if (v.length === 3) un.set(t, v[0] / 3 + v[1] / 3 + v[2] / 3);
    metrosIn.push({ cbsa: code, pop: (pop.get(code)?.pop2024 as number | null | undefined) ?? null, hpi: hp, income: inc, unemp: un });
  }
  const { backtest, forecasts } = buildForecast({ metros: metrosIn, pmms: pm.quarterly });
  const fcInputs = [
    { input: "FHFA House Price Index (all-transactions, metro; division-weighted by Census population for split metros)", license: SOURCE_LICENSE.fhfa.license },
    { input: "BEA per-capita personal income (CBSA aggregate of counties)", license: SOURCE_LICENSE.bea.license },
    { input: "BLS Local Area Unemployment Statistics", license: SOURCE_LICENSE.bls.license },
    { input: "Census population estimates, CBSA", license: SOURCE_LICENSE.census_pop.license },
    { input: "Census ACS 1-year B19013 median household income", license: SOURCE_LICENSE.acs.license },
    { input: "Freddie Mac PMMS 30-yr rate via FRED", license: SOURCE_LICENSE.pmms.license },
  ];
  const byCode = new Map(rows.map((r) => [r.cbsa, r]));
  const govRows = [...cbsas.keys()].filter((c) => fhfa.has(c)).map((c) => {
    const r = byCode.get(c);
    const p = pop.get(c);
    const hp = fhfa.get(c)!; const hl = Math.max(...hp.keys());
    const inc = bea.get(c); const il = inc ? Math.max(...inc.keys()) : null;
    const bb = bls.get(c); const bl = bb ? maxKey(bb.m) : null;
    return {
      cbsa: c, name: cbsas.get(c)!.title, pop: p?.pop2024 ?? null, hpi_method: hpiMethod.get(c) ?? null, hpi_latest: round(hp.get(hl)!, 2), hpi_period: qs2(hl),
      hpi_yoy: round(pctChange(hp.get(hl), hp.get(hl - 4))), hpi_5y: round(pctChange(hp.get(hl), hp.get(hl - 20))),
      income_acs: acs.get(c)?.get(2024) ?? null, income_pc_bea: round(il && inc ? inc.get(il)! : null, 0),
      unemployment: bb && bl ? bb.m.get(bl)! : null, pop_growth_4y: round(p ? pctChange(p.pop2024, p.base2020) : null),
      domestic_mig_rate: round(p && isNum(p.dom2024) && isNum(p.pop2024) ? p.dom2024 / p.pop2024 : null, 5),
      growth_score: (r?.growth_score as Num) ?? null,
    };
  });
  const paid = { meta: { version: VERSION, built: new Date().toISOString().slice(0, 10), note: "Model estimate from U.S. government inputs plus Freddie Mac PMMS; not a prediction of any home's value.", inputs: fcInputs, backtest, disclaimer: DISCLAIMER }, forecasts: forecasts.map((f) => ({ ...f, name: cbsas.get(f.cbsa)?.title ?? null, forecast_pct: round(f.forecast_pct, 4), low_80_pct: round(f.low_80_pct, 4), high_80_pct: round(f.high_80_pct, 4), naive_pct: round(f.naive_pct, 4) })), gov_fields: govRows };
  writeFileSync(join(ROOT, "data/paid/forecast.json"), JSON.stringify(paid));
  const { by_year, ...btSummary } = backtest;
  writeFileSync(join(OUT, "backtest.json"), JSON.stringify({ ...btSummary, by_year, note: "Summary statistics only; per-metro forecasts are not published on the free site.", disclaimer: DISCLAIMER }, null, 1));

  console.log(`metros: ${rows.length}; zillow matched: ${Object.keys(matched).length}, unmatched: ${unmatched.length}; forecasts: ${forecasts.length}`);
  console.log(`model MAE ${backtest.model.mae.toFixed(4)} vs naive ${backtest.naive_trailing_4q.mae.toFixed(4)}; beats naive: ${backtest.model_beats_naive}`);
}
function qs2(t: number) { return `${Math.floor(t / 4)}Q${(t % 4) + 1}`; }

main().catch((e) => { console.error(e); process.exit(1); });
