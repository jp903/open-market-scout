// SPDX-License-Identifier: AGPL-3.0-only
import { z } from "zod";
import { loadSnapshot, loadSeries, loadSources, resolveMetro, type Metro } from "./data.js";
import { ok, fail, type Envelope } from "./envelope.js";
import { callHosted } from "./hosted/client.js";
import { SOURCE_LICENSE } from "./config.js";

function srcRefs(snap: { meta: any }, fields: string[]) {
  const ids = new Set<string>();
  for (const f of fields) for (const id of snap.meta.field_sources?.[f] ?? []) ids.add(id);
  return [...ids].map((id) => { const x = SOURCE_LICENSE[id]; return x ? { name: x.name, license: x.license, url: x.url } : { name: id }; });
}
function attributionFor(snap: { meta: any }, fields: string[]): string {
  const ids = new Set<string>();
  for (const f of fields) for (const id of snap.meta.field_sources?.[f] ?? []) ids.add(id);
  const parts: string[] = [];
  if (ids.has("zillow")) parts.push(snap.meta.zillow_attribution);
  if (ids.has("realtor")) parts.push(`${snap.meta.realtor_attribution} (${snap.meta.realtor_url})`);
  parts.push("U.S. government sources and Freddie Mac PMMS via FRED as listed in sources[]");
  return parts.join(" · ");
}

export const METRIC_DOCS: Record<string, string> = {
  zhvi: "Zillow Home Value Index, all homes, middle tier, seasonally adjusted: latest month typical value.",
  zhvi_yoy: "ZHVI latest ÷ ZHVI 12 months earlier − 1.",
  zhvi_5y: "ZHVI latest ÷ ZHVI 60 months earlier − 1.",
  zori: "Zillow Observed Rent Index, typical asking rent, latest month.",
  income_acs: "Census ACS 1-year median household income (B19013), 2024. Only metros with 65k+ population are published.",
  income_pc_bea: "BEA per-capita personal income, county data summed to the metro (income ÷ population), latest year.",
  price_to_income: "ZHVI annual average ÷ BEA per-capita personal income for 2024.",
  overval_income: "Price-to-income ratio in 2024 ÷ its average 2000-2024 − 1. Positive means higher than the metro's own history.",
  overval_rent: "ZHVI ÷ (ZORI × 12) latest ÷ its average since 2015 − 1.",
  active_listings: "Realtor.com active for-sale listings, latest month.",
  active_yoy: "Active listings latest ÷ same month a year earlier − 1.",
  inventory_vs_2017_19: "Active listings ÷ average of the same calendar month in 2017-2019 − 1. Negative = fewer listings than the pre-2020 norm.",
  dom: "Realtor.com median days on market, latest month.",
  dom_yoy: "Median days on market latest ÷ same month a year earlier − 1.",
  price_reduced_share: "Share of active listings with a price reduction (Realtor.com), latest month.",
  price_cut_delta: "Price-reduced share minus its average for the same month in 2017-2019 (share points).",
  payment: "Estimated monthly cost: principal & interest on 80% of ZHVI at the latest Freddie Mac 30-yr rate plus an assumed 1.1%/yr of value for tax & insurance.",
  payment_to_income: "payment ÷ (ACS median household income ÷ 12).",
  unemployment: "BLS LAUS metro unemployment rate (%), latest month; see dates.unemployment_seasonally_adjusted.",
  hpi_latest: "FHFA all-transactions house price index (not seasonally adjusted), latest quarter. For metros FHFA publishes only as metropolitan divisions, hpi_method is \"division-weighted\" (population-weighted chain-link of the division indexes, base 100 at first common quarter from 1995Q1; level not comparable with native indexes).",
  hpi_yoy: "FHFA HPI latest ÷ four quarters earlier − 1.",
  pop: "Census 2024 population estimate.",
  score: "0-100 ranking device: mean percentile rank across metros of inventory vs 2017-19 (lower is higher), days-on-market YoY (lower), price-cut delta (lower), ZHVI YoY (higher). 50 = typical. Not a forecast.",
  growth_score: "0-100 equal-weight percentile composite of population growth, migration, natural change, income growth, unemployment level and change, and FHFA 5-yr growth. Needs 5 of 7 inputs.",
  forecast_12m: "Paid. Ridge-regression estimate of the next four quarters' FHFA HPI change from government inputs plus PMMS, with an 80% interval from walk-forward residuals and backtest statistics.",
};

async function snapshotEnv() { return loadSnapshot(); }

const NUMERIC = ["zhvi", "zhvi_yoy", "zhvi_5y", "zori", "zori_yoy", "income_acs", "income_pc_bea", "price_to_income", "overval_income", "overval_rent", "active_listings", "active_yoy", "inventory_vs_2017_19", "dom", "dom_yoy", "price_reduced_share", "price_cut_delta", "payment", "payment_to_income", "unemployment", "hpi_yoy", "pop", "pop_growth_4y", "income_growth_5y", "score", "growth_score"] as const;

const DEFAULT_FIELDS = ["zhvi", "zhvi_yoy", "zhvi_5y", "zori", "income_acs", "price_to_income", "overval_income", "overval_rent", "active_listings", "inventory_vs_2017_19", "dom", "dom_yoy", "price_reduced_share", "price_cut_delta", "payment", "payment_to_income", "unemployment", "score", "growth_score"];

export const schemas = {
  market_snapshot: { metro: z.string().describe("Metro name (e.g. 'Dallas') or 5-digit CBSA code") },
  compare_metros: { metros: z.array(z.string()).min(2).max(6).describe("2-6 metro names or CBSA codes") },
  rank_metros: {
    metric: z.enum(NUMERIC).describe("Metric to rank by"),
    order: z.enum(["desc", "asc"]).default("desc"),
    limit: z.number().int().min(1).max(50).default(10),
    min_population: z.number().int().min(0).default(250000).describe("Only rank metros with at least this population"),
  },
  metro_history: { metro: z.string(), series: z.enum(["zhvi", "zori", "active_listings", "median_days_on_market", "price_reduced_share", "annual"]).default("zhvi") },
  explain_metric: { metric: z.string().describe("A metric name such as overval_income, or 'list' for all") },
  data_sources: {},
  forecast_12m: { metro: z.string().describe("Metro name or CBSA code") },
  bulk_export: { limit: z.number().int().min(1).max(1000).default(100) },
};

export async function market_snapshot(a: { metro: string }): Promise<Envelope> {
  const snap = await snapshotEnv();
  const { metro, alternatives } = resolveMetro(snap, a.metro);
  if (!metro) return fail(404, "metro_not_found", `No metro matched '${a.metro}'.`);
  const fields = Object.keys(metro).filter((k) => !["cbsa", "name", "type", "states", "zillow_region", "dates"].includes(k));
  return ok({ metro, matched_alternatives: alternatives }, snap.meta.assumptions, srcRefs(snap, fields), attributionFor(snap, fields));
}

export async function compare_metros(a: { metros: string[] }): Promise<Envelope> {
  const snap = await snapshotEnv();
  const out: Record<string, unknown>[] = [];
  const missing: string[] = [];
  for (const q of a.metros) {
    const { metro } = resolveMetro(snap, q);
    if (!metro) { missing.push(q); continue; }
    const row: Record<string, unknown> = { cbsa: metro.cbsa, name: metro.name };
    for (const f of DEFAULT_FIELDS) row[f] = metro[f] ?? null;
    out.push(row);
  }
  if (out.length === 0) return fail(404, "metro_not_found", "None of the metros matched.");
  return ok({ metros: out, not_found: missing }, snap.meta.assumptions, srcRefs(snap, DEFAULT_FIELDS), attributionFor(snap, DEFAULT_FIELDS));
}

export async function rank_metros(a: { metric: (typeof NUMERIC)[number]; order?: "asc" | "desc"; limit?: number; min_population?: number }): Promise<Envelope> {
  const snap = await snapshotEnv();
  const order = a.order ?? "desc", limit = a.limit ?? 10, minPop = a.min_population ?? 250000;
  const list = snap.metros.filter((m) => typeof m[a.metric] === "number" && (m.pop ?? 0) >= minPop)
    .sort((x, y) => (order === "desc" ? 1 : -1) * ((y[a.metric] as number) - (x[a.metric] as number)))
    .slice(0, limit).map((m, i) => ({ rank: i + 1, cbsa: m.cbsa, name: m.name, [a.metric]: m[a.metric], pop: m.pop }));
  return ok({ metric: a.metric, order, min_population: minPop, results: list }, snap.meta.assumptions, srcRefs(snap, [a.metric]), attributionFor(snap, [a.metric]));
}

export async function metro_history(a: { metro: string; series?: string }): Promise<Envelope> {
  const snap = await snapshotEnv();
  const { metro } = resolveMetro(snap, a.metro);
  if (!metro) return fail(404, "metro_not_found", `No metro matched '${a.metro}'.`);
  const s = await loadSeries(metro.cbsa);
  if (!s) return fail(404, "series_not_found", "No history file for this metro.");
  const key = a.series ?? "zhvi";
  const data = key === "annual" ? { years: s.annual.years, zhvi_avg: s.annual.zhvi_avg, income_pc_bea: s.annual.income_pc_bea, price_to_income: s.annual.price_to_income }
    : { months: s.months, values: s[key] };
  const f = key === "annual" ? "price_to_income" : key === "zhvi" || key === "zori" ? key : key === "active_listings" ? "active_listings" : key === "median_days_on_market" ? "dom" : "price_reduced_share";
  return ok({ cbsa: metro.cbsa, name: metro.name, series: key, ...data }, snap.meta.assumptions, srcRefs(snap, [f]), attributionFor(snap, [f]));
}

export async function explain_metric(a: { metric: string }): Promise<Envelope> {
  const snap = await snapshotEnv();
  const m = a.metric.trim();
  if (m === "list") return ok({ metrics: METRIC_DOCS }, snap.meta.assumptions, []);
  const d = METRIC_DOCS[m];
  if (!d) return fail(404, "metric_not_found", `Unknown metric '${m}'. Use 'list' to see all.`);
  return ok({ metric: m, definition: d, inputs: snap.meta.field_sources?.[m] ?? [] }, snap.meta.assumptions, srcRefs(snap, [m]));
}

export async function data_sources(): Promise<Envelope> {
  const snap = await snapshotEnv();
  const s = await loadSources();
  return ok({ sources: s.sources, notes: s.notes, tiers: "Zillow- and Realtor.com-derived figures are free-tier only. The paid forecast uses only U.S. government inputs plus Freddie Mac PMMS." }, snap.meta.assumptions,
    s.sources.map((x: any) => ({ name: x.name, license: x.license, url: x.url })), s.attribution);
}

export async function forecast_12m(a: { metro: string }, requestId?: string): Promise<Envelope> {
  return callHosted(`/v1/forecast/${encodeURIComponent(a.metro)}`, { requestId });
}
export async function bulk_export(a: { limit?: number }, requestId?: string): Promise<Envelope> {
  return callHosted(`/v1/export?limit=${a.limit ?? 100}`, { requestId });
}

export const TOOLS: { name: string; description: string; paid: boolean; run: (a: any) => Promise<Envelope> }[] = [
  { name: "market_snapshot", paid: false, run: market_snapshot, description: "What do current housing-market indicators say for one metro? Returns home value, rent, price-to-income, valuation versus history, inventory, days on market, price cuts, payment-to-income and scores, with sources and assumptions." },
  { name: "compare_metros", paid: false, run: compare_metros, description: "How do 2-6 metros compare side by side? Returns the same headline indicators for each metro." },
  { name: "rank_metros", paid: false, run: rank_metros, description: "Which metros rank highest or lowest on one indicator? Ranks metros above a population floor by a chosen metric." },
  { name: "metro_history", paid: false, run: metro_history, description: "How have a metro's values moved over time? Returns monthly ZHVI, rent, listings, days on market or price-cut share (2015+), or the annual price-to-income history." },
  { name: "explain_metric", paid: false, run: explain_metric, description: "What does a metric mean and how is it computed? Returns the plain-English definition and inputs; use 'list' for all metrics." },
  { name: "data_sources", paid: false, run: data_sources, description: "Where does the data come from and under what terms? Lists every source, license, vintage and attribution." },
  { name: "forecast_12m", paid: true, run: forecast_12m, description: "What is the model estimate for a metro's next-12-month house-price change? Paid: needs an Agent key (OMS_API_KEY, OMS_HOSTED_URL); returns estimate, 80% range and backtest results from government inputs only." },
  { name: "bulk_export", paid: true, run: bulk_export, description: "Can I get government-sourced metro fundamentals plus forecasts in bulk? Paid: needs an Agent key; returns FHFA, Census, BEA, BLS fields and forecasts for many metros." },
];
export type { Metro };
