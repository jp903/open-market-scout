#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { VERSION } from "./config.js";
import { TOOLS, schemas } from "./tools.js";
import { Usage } from "./usage.js";

const server = new McpServer({ name: "open-market-scout", version: VERSION });
const usage = new Usage();
let clientRecorded = false;
const recordClient = () => {
  if (clientRecorded) return;
  const c = server.server.getClientVersion();
  if (!c) return;
  clientRecorded = true;
  usage.client(c.name, c.version);
};
server.server.oninitialized = () => { recordClient(); };
for (const t of TOOLS) {
  const shape = (schemas as Record<string, any>)[t.name];
  server.tool(t.name, t.description, shape, async (args: any) => {
    try {
      recordClient();
      usage.toolCall(t.name);
      const env = await t.run(args);
      if (env.status === 402) usage.upgradePrompt();
      return { content: [{ type: "text" as const, text: JSON.stringify(env, null, 1) }], isError: env.status >= 400 };
    } catch (e) {
      return { content: [{ type: "text" as const, text: JSON.stringify({ status: 500, error: "internal_error", message: (e as Error).message }) }], isError: true };
    }
  });
}
await server.connect(new StdioServerTransport());
