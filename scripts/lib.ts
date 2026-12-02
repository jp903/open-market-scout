// SPDX-License-Identifier: AGPL-3.0-only
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const SKIP_DIRS = new Set(["node_modules", "dist", "dist-mcpb", ".git", "work", "private"]);
const SKIP_PATHS = new Set(["data/raw", "data/paid", "scripts/.banned_names", "package-lock.json"]);
/** Input briefs written by the project owner, not part of the shipped repo. */
export const INPUT_DOCS = new Set(["CLAUDE.md", "HANDOFF.md", "PLAN.md", "run_claude.sh", "work_prompt_build.txt", "work_prompt_fix1.txt"]);
const TEXT_EXT = /\.(ts|js|mjs|py|html|css|md|json|yml|yaml|txt|sh)$|^LICENSE$/;

/** Files that would be tracked: everything not ignored by .gitignore (approximated) under the repo root. */
export function trackedFiles(root = process.cwd(), opts: { text?: boolean; includeInputs?: boolean; research?: boolean } = {}): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const rel = relative(root, full);
      if (SKIP_DIRS.has(name) || SKIP_PATHS.has(rel)) continue;
      if (rel === "research" && !opts.research) continue;
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (st.size < 8_000_000) {
        if (!opts.includeInputs && INPUT_DOCS.has(rel)) continue;
        if (opts.text && !TEXT_EXT.test(name)) continue;
        out.push(rel);
      }
    }
  };
  walk(root);
  return out;
}

export const read = (p: string) => readFileSync(p, "utf8");

export function finish(name: string, problems: string[]): never {
  if (problems.length) { console.error(`${name}: FAIL`); for (const p of problems.slice(0, 40)) console.error("  " + p); process.exit(1); }
  console.log(`${name}: PASS`);
  process.exit(0);
}
