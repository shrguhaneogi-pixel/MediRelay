# MediRelay AI

Deterministic clinical supply-chain continuity engine, interactive what-if stress simulator, and AI-synthesized shift handoff workspace.

## Architecture Overview

```text
Facility Inventory (Baseline / CSV / JSON)
  -> Deterministic Continuity Engine (FEFO Expiry, Stockout Forecast, Redistribution, Procurement Gap)
  -> Interactive Stress Layer (Lead-Time Shock, Demand Surge, Cold-Chain Excursion, Facility Isolation)
  -> AI Decision Brief (Gemini 2.5 Flash or Deterministic Fallback, strictly grounded in engine numbers)
  -> Persistence, RBAC & Audit Trail (Postgres/Drizzle or In-Memory, Upstash/Local Rate Limit, Webhook/Dry-Run Alerts)
```

## Environment Variables

| Variable | Required | Fallback when Unset |
| --- | --- | --- |
| `DATABASE_URL` | Optional | Ephemeral in-memory repository store |
| `UPSTASH_REDIS_REST_URL` | Optional | Local in-memory sliding-window rate limiter |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | Local in-memory sliding-window rate limiter |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Optional | Deterministic clinical fallback brief |
| `ALERT_WEBHOOK_URL` | Optional | Dry-run structured alert logging |
| `AUTH_SECRET` | Production API auth | Fail-closed `401` on protected mutating/audit API routes |
| `DEV_MOCK_ROLE` | Dev/E2E only | Ignored when `NODE_ENV=production` or `VERCEL_ENV=production` |

## 60-Second Evaluator Walkthrough

1. **Open the Workspace (`/`):** Inspect the live KPI Ribbon, Network Overview, FEFO Expiry Ledger, Redistribution Queue, and Procurement & Gap views.
2. **Trigger a What-If Shock:** Click **Stress Test** in the top command bar and select a preset (e.g., *Port Delay + Cold-Chain Excursion*) to see real-time deltas.
3. **Load Custom Surge Data:** Click **Upload Dataset**, then click **Load Sample Surge Dataset** (or **Download Sample CSV**) to ingest a 5-facility surge dataset and recalculate the pipeline.
4. **Generate Decision Brief:** Click **Generate Decision Brief** to synthesize an executive summary grounded in the deterministic engine outputs.
5. **Inspect Audit & Runtime Mode:** Click **Audit** in the top command bar to view live runtime badges (`Storage`, `Rate Limit`, `Alerts`) and recent audit events.
6. **Export Clinical Handoff:** Click **Export Handoff** to copy Markdown, download the formula-safe CSV action queue, download JSON, or print a clean clinical handoff sheet.

## Verification Commands

```bash
npm run typecheck
npm run test
npm run lint
npm run build
npm run preflight
npm run test:e2e
```
