// SPDX-License-Identifier: AGPL-3.0-only
// CHECK-WORDING: no investment-advice wording and no third-party trademark in product files.
import { trackedFiles, read, finish } from "./lib.js";

const A = ["bu", "y"].join(""), B = ["sell", "now"].join(" ");
const RULES: [RegExp, string][] = [
  [new RegExp(`\\b${A}(ing|s)?\\b`, "i"), "advice word"],
  [new RegExp(`\\b${B}\\b`, "i"), "advice phrase"],
  [new RegExp(["good", "deal"].join(" "), "i"), "advice phrase"],
  [new RegExp(`\\brecommend(s|ed|ation|ations)?\\b`, "i"), "advice word"],
  [new RegExp(["guarantee", "d"].join(""), "i"), "advice word"],
  [new RegExp(["will", "crash"].join(" "), "i"), "advice phrase"],
  [new RegExp(["Re", "venture"].join(""), "i"), "third-party trademark in product files"],
];
const problems: string[] = [];
for (const f of trackedFiles(process.cwd(), { text: true })) {
  if (f === "scripts/check-wording.ts" || f.startsWith("review/")) continue; // review/ = reviewer brief, not shipped
  const text = read(f).replace(/https?:\/\/\S+/g, "");
  text.split("\n").forEach((line, i) => {
    for (const [re, why] of RULES) if (re.test(line)) problems.push(`${f}:${i + 1} ${why}`);
  });
}
finish("CHECK-WORDING", problems);
