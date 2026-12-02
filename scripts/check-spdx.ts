// SPDX-License-Identifier: AGPL-3.0-only
// CHECK-SPDX: every .ts/.js/.py (and .mjs) source file carries the SPDX header in its first lines.
import { trackedFiles, read, finish } from "./lib.js";

const problems: string[] = [];
for (const f of trackedFiles(process.cwd(), { includeInputs: true })) {
  if (!/\.(ts|js|py|mjs)$/.test(f)) continue;
  const head = read(f).split("\n").slice(0, 3).join("\n");
  if (!head.includes("SPDX-License-Identifier: AGPL-3.0-only")) problems.push(`${f}: missing SPDX header`);
}
finish("CHECK-SPDX", problems);
