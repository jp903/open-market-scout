# MCP_SMOKE

Run: 2026-12-02T05:09:03.790Z · server: `node dist/src/mcp.js` over stdio · hosted stub: local, test key generated at run time (never printed).

Tools listed (8): market_snapshot, compare_metros, rank_metros, metro_history, explain_metric, data_sources, forecast_12m, bulk_export

| Tool | Mode | Status | Result |
|---|---|---|---|
| market_snapshot | no key | 200 | OK |
| compare_metros | no key | 200 | OK |
| rank_metros | no key | 200 | OK |
| metro_history | no key | 200 | OK |
| explain_metric | no key | 200 | OK |
| data_sources | no key | 200 | OK |
| forecast_12m | no key | 402 | OK (402 payment_required, upgrade url present) |
| bulk_export | no key | 402 | OK (402 payment_required, upgrade url present) |
| forecast_12m | test key (local stub) | 200 | OK (data returned; key not echoed; no Zillow/Realtor fields) |
| bulk_export | test key (local stub) | 200 | OK (data returned; key not echoed; no Zillow/Realtor fields) |

Result: PASS
