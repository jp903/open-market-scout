#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
// Usage: open-market-scout <tool> [json-args]   e.g.  open-market-scout market_snapshot '{"metro":"Dallas"}'
import { TOOLS } from "./tools.js";
import { Usage, defaultUsageFile } from "./usage.js";

const [name, raw] = process.argv.slice(2);
if (name === "stats") {
  console.log(`Local usage counts (${defaultUsageFile()}); nothing is sent anywhere.`);
  console.log(JSON.stringify(new Usage().snapshot().days, null, 1));
  process.exit(0);
}
const tool = TOOLS.find((t) => t.name === name);
if (!tool) {
  console.error(`Usage: open-market-scout <tool> [json-args]\nCommands: stats\nTools: ${TOOLS.map((t) => t.name).join(", ")}`);
  process.exit(name ? 2 : 0);
}
const env = await tool.run(raw ? JSON.parse(raw) : {});
console.log(JSON.stringify(env, null, 1));
process.exit(env.status >= 400 ? 1 : 0);
