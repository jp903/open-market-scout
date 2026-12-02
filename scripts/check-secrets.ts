// SPDX-License-Identifier: AGPL-3.0-only
// CHECK-SECRETS: no keys/tokens hard-coded in tracked files.
import { trackedFiles, read, finish } from "./lib.js";

const PATTERNS: [RegExp, string][] = [
  [/sk_(live|test)_[A-Za-z0-9]{10,}/, "Stripe secret key"],
  [/rk_(live|test)_[A-Za-z0-9]{10,}/, "Stripe restricted key"],
  [/whsec_[A-Za-z0-9]{12,}/, "webhook secret"],
  [/oms_(live|test)_[A-Za-z0-9_-]{16,}/, "Open Market Scout API key"],
  [/(api[_-]?key|secret|token|password)\s*[:=]\s*["'][A-Za-z0-9_\-/+]{16,}["']/i, "assigned credential"],
  [/AKIA[0-9A-Z]{16}/, "cloud key"],
  [/ghp_[A-Za-z0-9]{30,}/, "GitHub token"],
  [/[?&](key|api_key|apikey)=[A-Za-z0-9]{20,}/i, "key in URL"],
];
const problems: string[] = [];
for (const f of trackedFiles(process.cwd(), { text: true, includeInputs: true })) {
  if (f === "scripts/check-secrets.ts") continue;
  read(f).split("\n").forEach((line, i) => { for (const [re, why] of PATTERNS) if (re.test(line)) problems.push(`${f}:${i + 1} ${why}`); });
}
finish("CHECK-SECRETS", problems);
