// SPDX-License-Identifier: AGPL-3.0-only
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { dirname } from "node:path";

export const UA = "open-market-scout-pipeline/0.1 (contact: jp@msascoutai.com)";

/** Minimal RFC-4180 CSV parser (quotes, doubled quotes, CRLF). Returns rows of trimmed-not strings. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
    else if (c === "\r") { /* skip */ }
    else f += c;
  }
  if (f.length > 0 || row.length > 0) { row.push(f); rows.push(row); }
  return rows;
}

export function num(s: string | undefined): number | null {
  if (s === undefined) return null;
  const t = s.trim();
  if (t === "" || t === "-" || t === "NA" || t === "null") return null;
  const v = Number(t.replace(/,/g, ""));
  return Number.isFinite(v) ? v : null;
}

export function sha256File(p: string): string {
  return createHash("sha256").update(readFileSync(p)).digest("hex");
}

export async function download(url: string, dest: string): Promise<void> {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

export function fileDate(p: string): string {
  return statSync(p).mtime.toISOString().slice(0, 10);
}

export function fileExists(p: string): boolean { return existsSync(p) && statSync(p).size > 0; }

export function unzipText(zip: string, member: string, encoding: BufferEncoding = "latin1"): string {
  return execFileSync("unzip", ["-p", zip, member], { maxBuffer: 1 << 30 }).toString(encoding);
}

/** Read first worksheet of an .xlsx into rows of strings (via unzip; handles shared + inline strings). */
export function readXlsx(path: string): string[][] {
  const shared = unzipText(path, "xl/sharedStrings.xml", "utf8");
  const strings: string[] = [];
  for (const m of shared.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
    strings.push([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(""));
  }
  const dec = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  const sheet = unzipText(path, "xl/worksheets/sheet1.xml", "utf8");
  const out: string[][] = [];
  for (const rm of sheet.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cm of rm[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1];
      const col = /r="([A-Z]+)\d+"/.exec(attrs)![1];
      let ci = 0;
      for (const ch of col) ci = ci * 26 + (ch.charCodeAt(0) - 64);
      ci -= 1;
      let val = "";
      const body = cm[2] ?? "";
      const v = /<v>([\s\S]*?)<\/v>/.exec(body);
      if (/t="s"/.test(attrs) && v) val = strings[Number(v[1])] ?? "";
      else if (/t="inlineStr"/.test(attrs)) val = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join("");
      else if (v) val = v[1];
      row[ci] = dec(val);
    }
    for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = "";
    out.push(row);
  }
  return out;
}
