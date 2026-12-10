import { NextResponse } from 'next/server';
import { generateText, Output } from 'ai';
import { google } from '@ai-sdk/google';
import { z } from 'zod';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  DecisionBriefSchema,
  type DecisionBrief,
} from '@/types/supply-chain';

const BriefRequestSchema = z.object({
  scenarioName: z.string().trim().min(1).max(120),
  summary: z.object({
    criticalStockoutsCount: z.number().finite(),
    totalExpiringUnitsAtRisk: z.number().finite(),
    expiringUnitsSavedByProposals: z.number().finite(),
    totalProposedTransferUnits: z.number().finite(),
    totalApprovedTransferUnits: z.number().finite(),
    totalProcurementGapUnits: z.number().finite(),
  }),
  criticalForecasts: z
    .array(
      z.object({
        facilityId: z.string().max(64),
        medicineId: z.string().max(64),
        usableStock: z.number().finite(),
        daysOfStock: z.number().finite().nullable(),
        effectiveLeadTimeDays: z.number().finite(),
        riskLevel: z.enum(['critical', 'warning', 'healthy']),
      })
    )
    .max(20),
  topProposals: z
    .array(
      z.object({
        id: z.string().max(80),
        medicineId: z.string().max(64),
        fromFacilityId: z.string().max(64),
        toFacilityId: z.string().max(64),
        quantity: z.number().finite(),
        expiryUnitsSaved: z.number().finite(),
        status: z.enum(['proposed', 'approved', 'rejected']),
      })
    )
    .max(20),
  procurementGaps: z
    .array(
      z.object({
        facilityId: z.string().max(64),
        medicineId: z.string().max(64),
        recommendedOrderQty: z.number().finite(),
        confirmedIncomingTransfers: z.number().finite(),
        urgency: z.enum(['critical', 'warning', 'healthy']),
      })
    )
    .max(20),
});

type BriefRequest = z.infer<typeof BriefRequestSchema>;

export function buildDeterministicFallbackBrief(
  input: BriefRequest
): DecisionBrief {
  const { summary, criticalForecasts, topProposals, procurementGaps } = input;
  const criticalCount = summary.criticalStockoutsCount;

  const executiveSummary =
    `Under "${input.scenarioName}", the deterministic continuity engine identifies ` +
    `${criticalCount} critical stockout pair(s) and ${summary.totalExpiringUnitsAtRisk} units at expiry risk. ` +
    `Proposed FEFO redistributions total ${summary.totalProposedTransferUnits} units ` +
    `(${summary.totalApprovedTransferUnits} approved), saving ${summary.expiringUnitsSavedByProposals} units from expiry ` +
    `and leaving a residual procurement gap of ${summary.totalProcurementGapUnits} units.`;

  const rootCauses = criticalForecasts.slice(0, 4).map((f) => ({
    facilityId: f.facilityId,
    medicineId: f.medicineId,
    explanation:
      `${f.facilityId} holds ${f.usableStock} usable units of ${f.medicineId} ` +
      `(${f.daysOfStock ?? 0}d cover vs ${f.effectiveLeadTimeDays}d effective lead time), classifying it as ${f.riskLevel}.`,
  }));

  const recommendedActions: DecisionBrief['recommendedActions'] = [];
  for (const proposal of topProposals.slice(0, 3)) {
    recommendedActions.push({
      priority: proposal.status === 'approved' ? 'short_term' : 'immediate',
      action: `${proposal.status === 'approved' ? 'Dispatch approved' : 'Approve'} ${proposal.quantity} units of ${proposal.medicineId} from ${proposal.fromFacilityId} to ${proposal.toFacilityId} (${proposal.id}).`,
      tradeOff: `Saves ${proposal.expiryUnitsSaved} expiring units while preserving donor safety stock.`,
    });
  }

  for (const gap of procurementGaps.filter((g) => g.recommendedOrderQty > 0).slice(0, 2)) {
    recommendedActions.push({
      priority: gap.urgency === 'critical' ? 'immediate' : 'short_term',
      action: `Issue supplier PO for ${gap.recommendedOrderQty} units of ${gap.medicineId} at ${gap.facilityId}.`,
      tradeOff: `Accounts for ${gap.confirmedIncomingTransfers} confirmed incoming transfer units.`,
    });
  }

  return {
    executiveSummary,
    rootCauses,
    recommendedActions,
    alternativeStrategies: [
      'Split urgent replenishment between immediate inter-facility FEFO transfers and expedited supplier POs.',
      'Re-evaluate safety stock floors if demand multiplier exceeds 1.5x for more than 7 days.',
    ],
    operationalNotes: [
      `Active scenario: ${input.scenarioName}.`,
      `Approved transfers: ${summary.totalApprovedTransferUnits} / ${summary.totalProposedTransferUnits} proposed units.`,
    ],
    authorizationNotice:
      'All transfer proposals and procurement orders require sign-off from an authorized pharmacist or regional supply officer.',
    source: 'deterministic_fallback',
  };
}

export async function POST(request: Request): Promise<NextResponse> {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();

  const auth = await requireRole(['ops_lead', 'analyst'], request);
  if (!auth.ok) {
    return auth.response;
  }

  const rateLimit = await checkRateLimit(`brief:${auth.user.id}`, {
    limit: 10,
    windowMs: 60_000,
  });
  if (!rateLimit.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((rateLimit.resetAt - Date.now()) / 1000)
    );
    logger.warn('Brief rate limit exceeded', {
      route: '/api/brief',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 429,
      meta: { actorId: auth.user.id, retryAfterSec },
    });
    return NextResponse.json(
      { error: 'Rate limit exceeded. Try again shortly.' },
      {
        status: 429,
        headers: { 'Retry-After': String(retryAfterSec) },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body' },
      { status: 400 }
    );
  }

  const parsed = BriefRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid brief payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  if (!apiKey) {
    const fallback = buildDeterministicFallbackBrief(input);
    const durationMs = Date.now() - startedAt;
    await recordAuditEvent(auth.user.id, 'BRIEF_GENERATED', input.scenarioName, {
      durationMs,
      model: 'deterministic_fallback',
      source: fallback.source,
    });
    logger.info('Generated deterministic fallback brief', {
      route: '/api/brief',
      requestId,
      durationMs,
      status: 200,
      meta: { source: fallback.source },
    });
    return NextResponse.json(fallback);
  }

  try {
    const result = await generateText({
      model: google('gemini-2.5-flash'),
      output: Output.object({ schema: DecisionBriefSchema }),
      system:
        'You are a clinical supply-chain analyst for MediRelay AI. ' +
        'Synthesize a concise, factual Decision Brief strictly from the provided deterministic engine numbers. ' +
        'NEVER invent, recalculate, or alter any quantities, days of stock, or lead times. ' +
        'Set source to "gemini".',
      prompt: JSON.stringify(input),
    });

    const brief: DecisionBrief = {
      ...result.output,
      source: 'gemini' as const,
    };
    const durationMs = Date.now() - startedAt;
    await recordAuditEvent(auth.user.id, 'BRIEF_GENERATED', input.scenarioName, {
      durationMs,
      model: 'gemini-2.5-flash',
      source: brief.source,
    });
    logger.info('Generated Gemini brief', {
      route: '/api/brief',
      requestId,
      durationMs,
      status: 200,
      meta: { source: brief.source },
    });

    return NextResponse.json(brief);
  } catch {
    const fallback = buildDeterministicFallbackBrief(input);
    const durationMs = Date.now() - startedAt;
    await recordAuditEvent(auth.user.id, 'BRIEF_GENERATED', input.scenarioName, {
      durationMs,
      model: 'deterministic_fallback',
      source: fallback.source,
      fallbackReason: 'gemini_error',
    });
    return NextResponse.json(fallback);
  }
}
