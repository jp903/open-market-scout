// SPDX-License-Identifier: AGPL-3.0-only
// Builds dist-mcpb/open-market-scout-0.1.0.mcpb (MCPB = zip with manifest.json) and writes its sha256 into server.json.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

const STAGE = "dist-mcpb/stage", OUT = "dist-mcpb/open-market-scout-0.1.0.mcpb";
rmSync("dist-mcpb", { recursive: true, force: true });
mkdirSync(STAGE, { recursive: true });
cpSync("dist/src", `${STAGE}/dist/src`, { recursive: true });
cpSync("site/data", `${STAGE}/site/data`, { recursive: true });
for (const f of ["manifest.json", "package.json", "LICENSE", "README.md", "DATA_LICENSES.md"]) cpSync(f, `${STAGE}/${f}`);
execFileSync("npm", ["install", "--omit=dev", "--no-audit", "--no-fund", "--ignore-scripts"], { cwd: STAGE, stdio: "ignore" });
let packed = false;
const r = spawnSync("npx", ["--yes", "@anthropic-ai/mcpb", "pack", STAGE, OUT], { encoding: "utf8" });
if (r.status === 0 && existsSync(OUT)) packed = true;
else {
  console.error("mcpb pack unavailable, falling back to zip:", (r.stderr || "").split("\n")[0]);
  execFileSync("zip", ["-qr", `../open-market-scout-0.1.0.mcpb`, "."], { cwd: STAGE });
  packed = existsSync(OUT);
}
if (!packed) { console.error("no bundle produced"); process.exit(1); }
const sha = createHash("sha256").update(readFileSync(OUT)).digest("hex");
const sj = JSON.parse(readFileSync("server.json", "utf8"));
sj.packages[0].fileSha256 = sha;
writeFileSync("server.json", JSON.stringify(sj, null, 2) + "\n");
console.log(`built ${OUT} sha256 ${sha}`);
