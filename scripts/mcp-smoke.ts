// SPDX-License-Identifier: AGPL-3.0-only
// Starts the stdio MCP server, lists tools, calls EVERY tool once (paid tools first without a key -> 402, then with a local stub key).
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { createHosted } from "../src/hosted/server.js";
import { KeyStore } from "../src/hosted/keystore.js";
import { Meter } from "../src/hosted/meter.js";

const ARGS: Record<string, Record<string, unknown>> = {
  market_snapshot: { metro: "Dallas" },
  compare_metros: { metros: ["Dallas", "Austin", "Columbus, OH"] },
  rank_metros: { metric: "score", order: "desc", limit: 5 },
  metro_history: { metro: "Columbus, OH", series: "zhvi" },
  explain_metric: { metric: "overval_income" },
  data_sources: {},
  forecast_12m: { metro: "Columbus, OH" },
  bulk_export: { limit: 3 },
};

async function session(env: Record<string, string>) {
  const transport = new StdioClientTransport({ command: process.execPath, args: ["dist/src/mcp.js"], env: { ...(process.env as Record<string, string>), OMS_USAGE_FILE: join(mkdtempSync(join(tmpdir(), "oms-usage-")), "usage.json"), ...env } });
  const client = new Client({ name: "smoke", version: "0.0.1" });
  await client.connect(transport);
  return client;
}
const text = (r: any): string => r.content?.[0]?.text ?? "";

async function main() {
  const dir = mkdtempSync(join(tmpdir(), "oms-smoke-"));
  const ks = new KeyStore(join(dir, "keys.json"));
  const { key } = ks.createKey("agent", true);
  const h = createHosted({ paidDataPath: "data/paid/forecast.json", keystore: ks, meter: new Meter(undefined, 1000) });
  await new Promise<void>((r) => h.server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(h.server.address() as AddressInfo).port}`;

  const out: string[] = ["# MCP_SMOKE", "", `Run: ${new Date().toISOString()} · server: \`node dist/src/mcp.js\` over stdio · hosted stub: local, test key generated at run time (never printed).`, ""];
  let failures = 0;
  const anon = await session({ OMS_API_KEY: "", OMS_HOSTED_URL: "" });
  const tools = (await anon.listTools()).tools;
  out.push(`Tools listed (${tools.length}): ${tools.map((t) => t.name).join(", ")}`, "", "| Tool | Mode | Status | Result |", "|---|---|---|---|");
  for (const t of tools) {
    const r = await anon.callTool({ name: t.name, arguments: ARGS[t.name] ?? {} });
    const j = JSON.parse(text(r));
    const paid = t.name === "forecast_12m" || t.name === "bulk_export";
    const good = paid ? j.status === 402 && j.error === "payment_required" && !!j.upgrade?.url : j.status === 200 && Array.isArray(j.assumptions) && Array.isArray(j.sources) && !!j.disclaimer;
    if (!good) failures++;
    out.push(`| ${t.name} | no key | ${j.status} | ${good ? "OK" : "FAIL"}${paid ? " (402 payment_required, upgrade url present)" : ""} |`);
  }
  await anon.close();
  const paidSession = await session({ OMS_API_KEY: key, OMS_HOSTED_URL: url });
  for (const name of ["forecast_12m", "bulk_export"]) {
    const r = await paidSession.callTool({ name, arguments: ARGS[name] });
    const t = text(r);
    const j = JSON.parse(t);
    const good = j.status === 200 && !t.includes(key) && !/zillow|realtor/i.test(t);
    if (!good) failures++;
    out.push(`| ${name} | test key (local stub) | ${j.status} | ${good ? "OK (data returned; key not echoed; no Zillow/Realtor fields)" : "FAIL"} |`);
  }
  await paidSession.close();
  h.server.close();
  out.push("", failures === 0 ? "Result: PASS" : `Result: FAIL (${failures})`);
  writeFileSync("MCP_SMOKE.md", out.join("\n") + "\n");
  console.log(out.join("\n"));
  process.exit(failures ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
