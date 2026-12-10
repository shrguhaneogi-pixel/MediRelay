import { z } from 'zod';
import { runContinuityPipeline } from '@/engine';
import type { PipelineResult, SimulationState } from '@/types/supply-chain';

export const StressTestConfigSchema = z.object({
  leadTimeShockDays: z.number().min(0).max(14),
  coldChainFailure: z.boolean(),
  isolatedFacilityIds: z.array(z.string()),
  demandShockPercent: z.number().min(-30).max(150),
});

export type StressTestConfig = z.infer<typeof StressTestConfigSchema>;

export const DEFAULT_STRESS_CONFIG: StressTestConfig = {
  leadTimeShockDays: 0,
  coldChainFailure: false,
  isolatedFacilityIds: [],
  demandShockPercent: 0,
};

export interface StressPreset {
  id: string;
  label: string;
  description: string;
  config: StressTestConfig;
}

export const STRESS_PRESETS: StressPreset[] = [
  {
    id: 'port-delay',
    label: 'Supplier Port Delay (+5d Lead Time)',
    description: 'Adds 5 days to all supplier replenishment lead times.',
    config: {
      leadTimeShockDays: 5,
      coldChainFailure: false,
      isolatedFacilityIds: [],
      demandShockPercent: 0,
    },
  },
  {
    id: 'fac-b-isolation',
    label: 'Facility B Isolation (Hub Offline)',
    description: 'Excludes FAC-B from all inbound and outbound transfers.',
    config: {
      leadTimeShockDays: 0,
      coldChainFailure: false,
      isolatedFacilityIds: ['FAC-B'],
      demandShockPercent: 0,
    },
  },
  {
    id: 'cold-chain-excursion',
    label: 'Cold-Chain Excursion (+40% Demand + Failure)',
    description:
      'Triggers +40% demand surge and cold-chain transit/expiry excursion.',
    config: {
      leadTimeShockDays: 0,
      coldChainFailure: true,
      isolatedFacilityIds: [],
      demandShockPercent: 40,
    },
  },
];

export interface StressDelta {
  criticalStockoutsDelta: number;
  expiryRiskUnitsDelta: number;
  transferProposalsDelta: number;
  residualProcurementGapDelta: number;
  networkContinuityDelta: number;
}

export function isStressConfigActive(config: StressTestConfig): boolean {
  return (
    config.leadTimeShockDays !== 0 ||
    config.coldChainFailure ||
    config.isolatedFacilityIds.length > 0 ||
    config.demandShockPercent !== 0
  );
}

/**
 * Pure, immutable transform applying what-if stress parameters on top of a SimulationState.
 */
export function applyStressConfig(
  baseState: SimulationState,
  config: StressTestConfig
): SimulationState {
  if (!isStressConfigActive(config)) {
    return baseState;
  }

  const isolatedSet = new Set(config.isolatedFacilityIds);
  const coldChainMedIds = new Set(
    baseState.medicines.filter((m) => m.requiresColdChain).map((m) => m.id)
  );

  const demandFactor = Math.max(0.1, 1 + config.demandShockPercent / 100);
  const nextDemandMultiplier = Number(
    (baseState.modifiers.demandMultiplier * demandFactor).toFixed(4)
  );

  const nextBatches = config.coldChainFailure
    ? baseState.batches.map((b) =>
        coldChainMedIds.has(b.medicineId) && b.expiryDaysFromNow > 0
          ? {
              ...b,
              expiryDaysFromNow: Math.max(
                1,
                Math.floor(b.expiryDaysFromNow / 2)
              ),
            }
          : b
      )
    : baseState.batches;

  const nextRoutes = baseState.transitRoutes
    .filter(
      (r) =>
        !isolatedSet.has(r.fromFacilityId) && !isolatedSet.has(r.toFacilityId)
    )
    .map((r) =>
      config.coldChainFailure ? { ...r, coldChainSupported: false } : r
    );

  return {
    ...baseState,
    batches: nextBatches,
    transitRoutes: nextRoutes,
    modifiers: {
      ...baseState.modifiers,
      demandMultiplier: nextDemandMultiplier,
      extraLeadTimeDays:
        baseState.modifiers.extraLeadTimeDays + config.leadTimeShockDays,
    },
  };
}

function continuityScore(result: PipelineResult): number {
  if (result.forecasts.length === 0) {
    return 100;
  }
  const healthy = result.forecasts.filter(
    (f) => f.riskLevel === 'healthy'
  ).length;
  return Math.round((healthy / result.forecasts.length) * 100);
}

/**
 * Computes numeric KPI deltas between an unstressed baseline and stressed pipeline output.
 */
export function computeStressDelta(
  baselineOutput: PipelineResult,
  stressedOutput: PipelineResult
): StressDelta {
  return {
    criticalStockoutsDelta:
      stressedOutput.summary.criticalStockoutsCount -
      baselineOutput.summary.criticalStockoutsCount,
    expiryRiskUnitsDelta: Number(
      (
        stressedOutput.summary.totalExpiringUnitsAtRisk -
        baselineOutput.summary.totalExpiringUnitsAtRisk
      ).toFixed(2)
    ),
    transferProposalsDelta:
      stressedOutput.transferProposals.length -
      baselineOutput.transferProposals.length,
    residualProcurementGapDelta:
      stressedOutput.summary.totalProcurementGapUnits -
      baselineOutput.summary.totalProcurementGapUnits,
    networkContinuityDelta:
      continuityScore(stressedOutput) - continuityScore(baselineOutput),
  };
}

export function runStressedPipeline(
  baseState: SimulationState,
  config: StressTestConfig
): PipelineResult {
  return runContinuityPipeline(applyStressConfig(baseState, config));
}
