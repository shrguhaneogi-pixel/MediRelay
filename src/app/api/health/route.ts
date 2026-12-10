import { NextResponse } from 'next/server';
import { hasDatabase } from '@/db';
import { getSessionUser } from '@/lib/auth';

export async function GET(request?: Request): Promise<NextResponse> {
  const user = await getSessionUser(request);

  return NextResponse.json({
    status: 'ok',
    service: 'medirelay-ai',
    aiConfigured: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY),
    authenticated: Boolean(user),
    runtime: {
      storage: hasDatabase() ? 'postgres' : 'in-memory',
      rateLimit:
        process.env.UPSTASH_REDIS_REST_URL &&
        process.env.UPSTASH_REDIS_REST_TOKEN
          ? 'upstash'
          : 'local',
      alerts: process.env.ALERT_WEBHOOK_URL ? 'webhook' : 'dry-run',
    },
    timestamp: new Date().toISOString(),
  });
}
