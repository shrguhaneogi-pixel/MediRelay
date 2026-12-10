import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET as listDatasetsGet, POST as uploadDatasetPost } from '@/app/api/datasets/route';
import { GET as getDatasetByIdGet } from '@/app/api/datasets/[id]/route';

describe('datasets API & RBAC', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('enforces RBAC on POST /api/datasets, returns 422 on invalid CSV, and validates UUID on GET /api/datasets/[id]', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AUTH_SECRET', 'datasets-test-secret');

    const unauthRes = await uploadDatasetPost(
      new Request('https://medirelay.example/api/datasets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test',
          format: 'csv',
          raw: 'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired\nFAC-A,Clinic A,10,2,5,20,false',
        }),
      })
    );
    expect(unauthRes.status).toBe(401);

    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('VERCEL_ENV', '');

    const viewerRes = await uploadDatasetPost(
      new Request('http://localhost/api/datasets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-dev-role': 'viewer',
        },
        body: JSON.stringify({
          name: 'Test',
          format: 'csv',
          raw: 'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired\nFAC-A,Clinic A,10,2,5,20,false',
        }),
      })
    );
    expect(viewerRes.status).toBe(403);

    const badCsvRes = await uploadDatasetPost(
      new Request('http://localhost/api/datasets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-dev-role': 'ops_lead',
        },
        body: JSON.stringify({
          name: 'Bad CSV',
          format: 'csv',
          raw: 'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired\nFAC-A,Clinic A,-10,2,5,20,false',
        }),
      })
    );
    expect(badCsvRes.status).toBe(422);

    const okCsvRes = await uploadDatasetPost(
      new Request('http://localhost/api/datasets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-dev-role': 'ops_lead',
        },
        body: JSON.stringify({
          name: 'Valid Dataset',
          format: 'csv',
          raw: 'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired\nFAC-A,Clinic A,5,1.25,10,45,false\nFAC-B,Depot B,100,2,10,18,false',
        }),
      })
    );
    expect(okCsvRes.status).toBe(201);
    const created = (await okCsvRes.json()) as {
      dataset: { id: string; name: string; facilityCount: number };
    };
    expect(created.dataset.name).toBe('Valid Dataset');
    expect(created.dataset.facilityCount).toBe(2);

    const listRes = await listDatasetsGet();
    expect(listRes.status).toBe(200);

    const invalidUuidRes = await getDatasetByIdGet(
      new Request('http://localhost/api/datasets/not-a-uuid'),
      { params: Promise.resolve({ id: 'not-a-uuid' }) }
    );
    expect(invalidUuidRes.status).toBe(400);

    const missingUuidRes = await getDatasetByIdGet(
      new Request('http://localhost/api/datasets/00000000-0000-4000-8000-000000000000'),
      { params: Promise.resolve({ id: '00000000-0000-4000-8000-000000000000' }) }
    );
    expect(missingUuidRes.status).toBe(404);

    const foundRes = await getDatasetByIdGet(
      new Request(`http://localhost/api/datasets/${created.dataset.id}`),
      { params: Promise.resolve({ id: created.dataset.id }) }
    );
    expect(foundRes.status).toBe(200);
  });
});
