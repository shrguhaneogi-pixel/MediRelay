# MediRelay AI — Vercel Deployment Guide

## Prerequisites
- Node.js 20+
- A Vercel account (`vercel` CLI or GitHub integration)
- Optional environment variables (all interactive demo flows work cleanly even when external DB/Redis/Webhook/AI keys are unset)

## Environment Variable Table

| Variable | Purpose | Production Behavior when Unset |
| --- | --- | --- |
| `DATABASE_URL` | Postgres persistence via Drizzle ORM | Uses in-memory repository store |
| `UPSTASH_REDIS_REST_URL` | Distributed rate limiting | Uses local sliding-window limiter |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash REST auth token | Uses local sliding-window limiter |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini 2.5 Flash Decision Brief | Uses deterministic fallback brief |
| `ALERT_WEBHOOK_URL` | Outbound HTTPS clinical alert webhook | Dry-run structured logging |
| `AUTH_SECRET` | Bearer token for protected API routes | Protected API routes fail closed (`401`) |

> **Security Note:** `DEV_MOCK_ROLE` and `x-dev-role` are hard-blocked whenever `NODE_ENV=production` or `VERCEL_ENV=production`. Outbound `ALERT_WEBHOOK_URL` requires `https:` in production and blocks loopback, link-local, and private IP ranges.

## 1. Deploy via Vercel CLI
```bash
npm i -g vercel
vercel login
vercel deploy --prod
```

## 2. Preflight & Post-Deploy Verification
1. Run local preflight after building:
   ```bash
   npm run build
   npm run preflight
   ```
2. Check health readiness on the live URL:
   ```bash
   curl https://<your-deployment-url>/api/health
   ```
   Expected `200 OK` JSON:
   `{"status":"ok","service":"medirelay-ai","aiConfigured":false,"runtime":{"storage":"in-memory","rateLimit":"local","alerts":"dry-run"},"timestamp":"..."}`
3. Open `/` in a browser and walk through Stress Test -> Upload Dataset (Load Sample Surge Dataset) -> Audit -> Export Handoff.
