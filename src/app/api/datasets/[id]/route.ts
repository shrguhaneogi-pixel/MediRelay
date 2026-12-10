import { NextResponse } from 'next/server';
import { getDatasetById } from '@/db/repository';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const dataset = await getDatasetById(id);

  if (!dataset) {
    return NextResponse.json({ error: 'Dataset not found' }, { status: 404 });
  }

  return NextResponse.json({ dataset });
}
