import { describe, expect, it } from 'vitest';
import { GET } from '@/app/api/audit/route';
import { recordAuditEvent } from '@/lib/audit';

describe('GET /api/audit', () => {
  it('enforces ops_lead RBAC and returns paginated audit logs', async () => {
    await recordAuditEvent('ops-1', 'SCENARIO_SAVED', 'scn-1', { title: 'A' });
    await recordAuditEvent('ops-1', 'DATASET_UPLOADED', 'ds-1', { name: 'B' });
    await recordAuditEvent('ops-1', 'BRIEF_GENERATED', 'scn-1', { ms: 12 });

    const unauthRes = await GET(
      new Request('http://localhost:3000/api/audit', {
        headers: { 'x-dev-role': 'none' },
      })
    );
    expect(unauthRes.status).toBe(401);

    const viewerRes = await GET(
      new Request('http://localhost:3000/api/audit', {
        headers: { 'x-dev-role': 'viewer' },
      })
    );
    expect(viewerRes.status).toBe(403);

    const analystRes = await GET(
      new Request('http://localhost:3000/api/audit', {
        headers: { 'x-dev-role': 'analyst' },
      })
    );
    expect(analystRes.status).toBe(403);

    const opsRes = await GET(
      new Request('http://localhost:3000/api/audit?limit=2&offset=1', {
        headers: { 'x-dev-role': 'ops_lead' },
      })
    );
    expect(opsRes.status).toBe(200);
    const body = (await opsRes.json()) as {
      items: Array<{ action: string }>;
      total: number;
    };
    expect(body.items).toHaveLength(2);
    expect(body.total).toBeGreaterThanOrEqual(3);
  });
});
