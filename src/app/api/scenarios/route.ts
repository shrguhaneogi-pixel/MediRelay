import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createScenario, listScenarios } from '@/db/repository';
import { recordAuditEvent } from '@/lib/audit';
import {
  checkClinicalThresholds,
  dispatchAlertWebhook,
} from '@/lib/alerts';
import { requireRole } from '@/lib/auth';
import { logger } from '@/lib/logger';
import { StressTestConfigSchema } from '@/lib/stress-test';
import {
  DecisionBriefSchema,
  type PipelineResult,
} from '@/types/supply-chain';

const PipelineResultSchema: z.ZodType<PipelineResult> = z.object({
  forecasts: z.array(
    z.object({
      facilityId: z.string(),
      medicineId: z.string(),
      usableStock: z.number(),
      expiredStock: z.number(),
      weightedDailyDemand: z.number(),
      daysOfStock: z.number().nullable(),
      effectiveLeadTimeDays: z.number(),
      riskLevel: z.enum(['critical', 'warning', 'healthy']),
      stockoutBeforeReplenishment: z.boolean(),
    })
  ),
  expiryProjections: z.array(
    z.object({
      batchId: z.string(),
      batchNumber: z.string(),
      facilityId: z.string(),
      medicineId: z.string(),
      quantity: z.number(),
      expiryDaysFromNow: z.number(),
      projectedConsumedBeforeExpiry: z.number(),
      excessUnitsAtRisk: z.number(),
      isExpired: z.boolean(),
    })
  ),
  transferProposals: z.array(
    z.object({
      id: z.string(),
      medicineId: z.string(),
      batchId: z.string(),
      fromFacilityId: z.string(),
      toFacilityId: z.string(),
      quantity: z.number(),
      transitDays: z.number(),
      remainingShelfLifeOnArrivalDays: z.number(),
      donorSafetyStockFloor: z.number(),
      donorRemainingAfterTransfer: z.number(),
      expiryUnitsSaved: z.number(),
      priorityScore: z.number(),
      status: z.enum(['proposed', 'approved', 'rejected']),
      requiresColdChain: z.boolean(),
      rationaleFacts: z.array(z.string()),
    })
  ),
  procurementRecommendations: z.array(
    z.object({
      facilityId: z.string(),
      medicineId: z.string(),
      targetStockForLeadTime: z.number(),
      safetyStockUnits: z.number(),
      usableCurrentStock: z.number(),
      confirmedIncomingTransfers: z.number(),
      existingPurchaseOrders: z.number(),
      recommendedOrderQty: z.number(),
      urgency: z.enum(['critical', 'warning', 'healthy']),
      effectiveLeadTimeDays: z.number(),
    })
  ),
  summary: z.object({
    criticalStockoutsCount: z.number(),
    totalExpiringUnitsAtRisk: z.number(),
    expiringUnitsSavedByProposals: z.number(),
    totalProposedTransferUnits: z.number(),
    totalApprovedTransferUnits: z.number(),
    totalProcurementGapUnits: z.number(),
  }),
});

const CreateScenarioSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Scenario title is required')
    .max(120, 'Scenario title must be <= 120 characters'),
  datasetId: z.string().uuid().nullable().optional(),
  stressConfig: StressTestConfigSchema,
  baselineResult: PipelineResultSchema,
  stressedResult: PipelineResultSchema,
  latestBrief: DecisionBriefSchema.nullable().optional(),
  isPublicShare: z.boolean().optional(),
});

export async function GET(): Promise<NextResponse> {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();

  try {
    const items = await listScenarios();
    logger.info('Listed scenarios', {
      route: '/api/scenarios',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 200,
      meta: { count: items.length },
    });
    return NextResponse.json({ scenarios: items });
  } catch (err) {
    logger.error('Failed to list scenarios', {
      route: '/api/scenarios',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 500,
      meta: { error: err instanceof Error ? err.message : 'Unknown error' },
    });
    return NextResponse.json(
      { error: 'Failed to list scenarios' },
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

  const parsed = CreateScenarioSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid scenario payload', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const record = await createScenario({
      title: parsed.data.title,
      createdBy: auth.user.id,
      datasetId: parsed.data.datasetId ?? null,
      stressConfig: parsed.data.stressConfig,
      baselineResult: parsed.data.baselineResult,
      stressedResult: parsed.data.stressedResult,
      latestBrief: parsed.data.latestBrief ?? null,
      isPublicShare: parsed.data.isPublicShare ?? false,
    });

    await recordAuditEvent(auth.user.id, 'SCENARIO_SAVED', record.id, {
      slug: record.slug,
      title: record.title,
    });

    const alerts = checkClinicalThresholds(parsed.data.stressedResult, {
      coldChainFailure: parsed.data.stressConfig.coldChainFailure,
    });
    if (alerts.length > 0) {
      await dispatchAlertWebhook(alerts, auth.user.id);
    }

    logger.info('Scenario saved', {
      route: '/api/scenarios',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 201,
      meta: { slug: record.slug },
    });

    return NextResponse.json({ scenario: record }, { status: 201 });
  } catch (err) {
    logger.error('Failed to save scenario', {
      route: '/api/scenarios',
      requestId,
      durationMs: Date.now() - startedAt,
      status: 500,
      meta: { error: err instanceof Error ? err.message : 'Unknown error' },
    });
    return NextResponse.json(
      { error: 'Failed to save scenario' },
      { status: 500 }
    );
  }
}
