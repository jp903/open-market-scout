// SPDX-License-Identifier: AGPL-3.0-only
// CHECK-NO-BANK: banned names (one per line) come from the gitignored scripts/.banned_names; never echoed or copied anywhere.
import { existsSync, readFileSync } from "node:fs";
import { trackedFiles, finish } from "./lib.js";

const P = "scripts/.banned_names";
if (!existsSync(P)) { console.error("CHECK-NO-BANK: FAIL (scripts/.banned_names missing)"); process.exit(1); }
const names = readFileSync(P, "utf8").split("\n").map((s) => s.trim().toLowerCase()).filter(Boolean);
const problems: string[] = [];
for (const f of trackedFiles(process.cwd(), { text: true, includeInputs: true, research: true })) {
  readFileSync(f, "utf8").toLowerCase().split("\n").forEach((line, i) => {
    names.forEach((n, k) => { if (line.includes(n)) problems.push(`${f}:${i + 1} matches banned entry #${k + 1}`); });
  });
}
finish("CHECK-NO-BANK", problems);
