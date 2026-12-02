// SPDX-License-Identifier: AGPL-3.0-only
// Runs every named check in order and prints a summary table (used for HANDOFF_RESULT.md).
import { spawnSync } from "node:child_process";

const STEPS: [string, string[]][] = [
  ["CHECK-BUILD", ["run", "build"]],
  ["CHECK-TEST", ["test"]],
  ["CHECK-TIEOUT", ["run", "check:tieout"]],
  ["CHECK-MCP", ["run", "mcp:smoke"]],
  ["CHECK-LICENSE", ["run", "check:license"]],
  ["CHECK-WORDING", ["run", "check:wording"]],
  ["CHECK-SECRETS", ["run", "check:secrets"]],
  ["CHECK-SPDX", ["run", "check:spdx"]],
  ["CHECK-NO-BANK", ["run", "check:nobank"]],
  ["CHECK-SITE", ["run", "check:site"]],
];
let failed = 0;
for (const [name, args] of STEPS) {
  const r = spawnSync("npm", ["--silent", ...args], { encoding: "utf8", env: { ...process.env, OMS_USAGE_FILE: "/tmp/oms-checkall-usage.json", OMS_API_KEY: "", OMS_HOSTED_URL: "" } });
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) console.log((r.stdout + r.stderr).split("\n").slice(-25).join("\n"));
}
process.exit(failed ? 1 : 0);
