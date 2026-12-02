// SPDX-License-Identifier: AGPL-3.0-only
// Privacy-safe usage counter: counts per UTC day only. No IPs, keys, prompts, arguments or user identifiers are stored.
// The stdio server writes to a LOCAL file and never makes a network call for telemetry.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export interface DayCounts {
  tool_calls: Record<string, number>;
  clients: Record<string, number>; // "name@version" from the MCP initialize handshake
  upgrade_prompts: number; // 402 payment_required responses returned
  checkout_clicks: number; // GET /go/checkout hits (hosted)
}
export interface UsageData { note: string; days: Record<string, DayCounts> }

const NOTE = "Counts only, per UTC day. No IPs, keys, prompts, arguments or user identifiers are stored.";
const empty = (): DayCounts => ({ tool_calls: {}, clients: {}, upgrade_prompts: 0, checkout_clicks: 0 });
const safe = (s: unknown) => String(s ?? "unknown").replace(/[^\w .@+-]/g, "").slice(0, 60) || "unknown";

export function defaultUsageFile(): string {
  return process.env.OMS_USAGE_FILE || join(homedir(), ".open-market-scout", "usage.json");
}

export class Usage {
  private data: UsageData;
  constructor(private file: string | null = defaultUsageFile(), private now: () => Date = () => new Date()) {
    this.data = { note: NOTE, days: {} };
    if (file && existsSync(file)) {
      try { const d = JSON.parse(readFileSync(file, "utf8")); if (d && typeof d.days === "object") this.data = { note: NOTE, days: d.days }; } catch { /* start fresh */ }
    }
  }
  private day(): DayCounts {
    const k = this.now().toISOString().slice(0, 10);
    return (this.data.days[k] ??= empty());
  }
  private save() {
    if (!this.file) return;
    try { mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(this.file, JSON.stringify(this.data, null, 1)); } catch { /* counting must never break a tool call */ }
  }
  toolCall(name: string) { const d = this.day(); const n = safe(name); d.tool_calls[n] = (d.tool_calls[n] ?? 0) + 1; this.save(); }
  client(name?: string, version?: string) { const d = this.day(); const k = `${safe(name)}@${safe(version)}`; d.clients[k] = (d.clients[k] ?? 0) + 1; this.save(); }
  upgradePrompt() { this.day().upgrade_prompts++; this.save(); }
  checkoutClick() { this.day().checkout_clicks++; this.save(); }
  snapshot(): UsageData { return JSON.parse(JSON.stringify(this.data)); }
}
