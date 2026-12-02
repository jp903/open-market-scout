// SPDX-License-Identifier: AGPL-3.0-only
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export interface Metro { cbsa: string; name: string; type: string; states: string[]; zillow_region: string | null; pop: number | null; [k: string]: unknown }
export interface Snapshot { meta: Record<string, any>; metros: Metro[] }

function bundledDir(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const rel of ["../site/data", "../../site/data"]) {
    const p = join(here, rel);
    if (existsSync(join(p, "metros.json"))) return p;
  }
  throw new Error("bundled site/data not found");
}

async function fetchJson(url: string): Promise<any> {
  const r = await fetch(url, { headers: { "User-Agent": "open-market-scout-mcp" } });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.json();
}

let cache: Snapshot | null = null;
export function resetCache() { cache = null; }

/** Bundled snapshot, or fresh JSON from OMS_DATA_URL (a base URL such as the Pages site's /data). Falls back to bundled on fetch error. */
export async function loadSnapshot(): Promise<Snapshot> {
  if (cache) return cache;
  const base = process.env.OMS_DATA_URL;
  if (base) {
    try { cache = await fetchJson(`${base.replace(/\/$/, "")}/metros.json`); return cache!; } catch { /* fall through to bundled */ }
  }
  cache = JSON.parse(readFileSync(join(bundledDir(), "metros.json"), "utf8"));
  return cache!;
}

export async function loadSeries(cbsa: string): Promise<any | null> {
  if (!/^\d{5}$/.test(cbsa)) return null;
  const base = process.env.OMS_DATA_URL;
  if (base) {
    try { return await fetchJson(`${base.replace(/\/$/, "")}/series/${cbsa}.json`); } catch { /* bundled */ }
  }
  const p = join(bundledDir(), "series", `${cbsa}.json`);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
}

export async function loadSources(): Promise<any> {
  return JSON.parse(readFileSync(join(bundledDir(), "sources.json"), "utf8"));
}

/** Resolve a metro by CBSA code, exact Zillow region, or case-insensitive prefix/substring of the CBSA title. Largest population wins ties. */
export function resolveMetro(snap: Snapshot, q: string): { metro: Metro | null; alternatives: string[] } {
  const s = q.trim().toLowerCase();
  if (!s) return { metro: null, alternatives: [] };
  const byCode = snap.metros.find((m) => m.cbsa === s);
  if (byCode) return { metro: byCode, alternatives: [] };
  const exact = snap.metros.filter((m) => (m.zillow_region ?? "").toLowerCase() === s || m.name.toLowerCase() === s);
  let c = exact;
  if (c.length === 0) c = snap.metros.filter((m) => m.name.toLowerCase().startsWith(s));
  if (c.length === 0) c = snap.metros.filter((m) => m.name.toLowerCase().includes(s));
  c = [...c].sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0));
  return { metro: c[0] ?? null, alternatives: c.slice(1, 6).map((m) => `${m.name} (${m.cbsa})`) };
}
