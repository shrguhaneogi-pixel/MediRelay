import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getScenarioBySlug, updateScenarioShare } from '@/db/repository';
import { getSessionUser, requireRole } from '@/lib/auth';

const PatchShareSchema = z.object({
  isPublicShare: z.boolean(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const { slug } = await context.params;
  const scenario = await getScenarioBySlug(slug);

  if (!scenario) {
    return NextResponse.json({ error: 'Scenario not found' }, { status: 404 });
  }

  if (!scenario.isPublicShare) {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json(
        { error: 'Scenario is private' },
        { status: 403 }
      );
    }
  }

  return NextResponse.json({ scenario });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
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

  const parsed = PatchShareSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid share payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { slug } = await context.params;
  const updated = await updateScenarioShare(slug, parsed.data.isPublicShare);

  if (!updated) {
    return NextResponse.json({ error: 'Scenario not found' }, { status: 404 });
  }

  return NextResponse.json({ scenario: updated });
}
