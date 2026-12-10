import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDatasetById } from '@/db/repository';

const DatasetIdSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  if (!DatasetIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid dataset ID' }, { status: 400 });
  }

  try {
    const dataset = await getDatasetById(id);

    if (!dataset) {
      return NextResponse.json({ error: 'Dataset not found' }, { status: 404 });
    }

    return NextResponse.json({ dataset });
  } catch {
    return NextResponse.json(
      { error: 'Failed to retrieve dataset' },
      { status: 500 }
    );
  }
}
