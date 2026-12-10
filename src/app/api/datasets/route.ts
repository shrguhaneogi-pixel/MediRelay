import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createDataset, listDatasets } from '@/db/repository';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole } from '@/lib/auth';
import { parseFacilityCsv, parseFacilityJson } from '@/lib/ingestion';
import { logger } from '@/lib/logger';

const DatasetUploadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Dataset name is required')
    .max(120, 'Dataset name must be <= 120 characters'),
  format: z.enum(['csv', 'json']),
  raw: z
    .string()
    .min(1, 'Dataset payload is required')
    .max(2_200_000, 'Dataset payload exceeds maximum size'),
});

export async function GET(): Promise<NextResponse> {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();

  try {
    const items = await listDatasets();
    logger.info('Listed datasets', {
      route: '/api/datasets',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 200,
      meta: { count: items.length },
    });
    return NextResponse.json({ datasets: items });
  } catch (err) {
    logger.error('Failed to list datasets', {
      route: '/api/datasets',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 500,
      meta: { error: err instanceof Error ? err.message : 'Unknown error' },
    });
    return NextResponse.json(
      { error: 'Failed to list datasets' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();

  const auth = await requireRole(['ops_lead', 'analyst'], request);
  if (!auth.ok) {
    return auth.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body' },
      { status: 400 }
    );
  }

  const parsedBody = DatasetUploadSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: 'Invalid dataset request', details: parsedBody.error.flatten() },
      { status: 400 }
    );
  }

  const { name, format, raw } = parsedBody.data;
  const ingestion =
    format === 'csv' ? parseFacilityCsv(raw) : parseFacilityJson(raw);

  if (!ingestion.ok) {
    logger.warn('Dataset ingestion validation failed', {
      route: '/api/datasets',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 422,
      meta: { errorCount: ingestion.errors.length, format },
    });
    return NextResponse.json(
      { error: 'Dataset validation failed', errors: ingestion.errors },
      { status: 422 }
    );
  }

  try {
    const record = await createDataset({
      name,
      uploadedBy: auth.user.id,
      payload: ingestion.data,
    });

    await recordAuditEvent(auth.user.id, 'DATASET_UPLOADED', record.id, {
      name: record.name,
      facilityCount: record.facilityCount,
      format,
    });

    logger.info('Dataset uploaded', {
      route: '/api/datasets',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 201,
      meta: { datasetId: record.id, facilityCount: record.facilityCount },
    });

    return NextResponse.json({ dataset: record }, { status: 201 });
  } catch (err) {
    logger.error('Failed to persist dataset', {
      route: '/api/datasets',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 500,
      meta: { error: err instanceof Error ? err.message : 'Unknown error' },
    });
    return NextResponse.json(
      { error: 'Failed to persist dataset' },
      { status: 500 }
    );
  }
}
