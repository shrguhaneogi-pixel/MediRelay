import { NextResponse } from 'next/server';
import { getAuditEvents } from '@/lib/audit';
import { requireRole } from '@/lib/auth';

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireRole(['ops_lead'], request);
  if (!auth.ok) {
    return auth.response;
  }

  const url = new URL(request.url);
  const limitParam = Number(url.searchParams.get('limit') ?? '50');
  const offsetParam = Number(url.searchParams.get('offset') ?? '0');

  const limit = Number.isFinite(limitParam) ? limitParam : 50;
  const offset = Number.isFinite(offsetParam) ? offsetParam : 0;

  const result = await getAuditEvents(limit, offset);
  return NextResponse.json(result);
}
