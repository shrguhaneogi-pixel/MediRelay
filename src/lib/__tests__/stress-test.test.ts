import { describe, expect, it } from 'vitest';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import { runContinuityPipeline } from '@/engine';
import {
  applyStressConfig,
  computeStressDelta,
  DEFAULT_STRESS_CONFIG,
  runStressedPipeline,
} from '@/lib/stress-test';

describe('stress-test engine', () => {
  it('is pure and does not mutate baseState', () => {
    const before = JSON.stringify(CHALLENGE_BASELINE_STATE);
    const stressed = applyStressConfig(CHALLENGE_BASELINE_STATE, {
      leadTimeShockDays: 5,
      coldChainFailure: true,
      isolatedFacilityIds: ['FAC-B'],
      demandShockPercent: 40,
    });
    const after = JSON.stringify(CHALLENGE_BASELINE_STATE);

    expect(after).toBe(before);
    expect(stressed.modifiers.extraLeadTimeDays).toBe(5);
    expect(stressed.transitRoutes.some((r) => r.fromFacilityId === 'FAC-B')).toBe(
      false
    );
  });

  it('blocks all transfers involving an isolated facility', () => {
    const result = runStressedPipeline(CHALLENGE_BASELINE_STATE, {
      ...DEFAULT_STRESS_CONFIG,
      isolatedFacilityIds: ['FAC-B'],
    });

    const involvesFacB = result.transferProposals.some(
      (t) => t.fromFacilityId === 'FAC-B' || t.toFacilityId === 'FAC-B'
    );
    expect(involvesFacB).toBe(false);
  });

  it('computes accurate baseline vs stressed deltas', () => {
    const baseline = runContinuityPipeline(CHALLENGE_BASELINE_STATE);
    const stressed = runStressedPipeline(CHALLENGE_BASELINE_STATE, {
      leadTimeShockDays: 6,
      coldChainFailure: true,
      isolatedFacilityIds: [],
      demandShockPercent: 50,
    });

    const delta = computeStressDelta(baseline, stressed);
    expect(delta.residualProcurementGapDelta).toBe(
      stressed.summary.totalProcurementGapUnits -
        baseline.summary.totalProcurementGapUnits
    );
    expect(delta.criticalStockoutsDelta).toBe(
      stressed.summary.criticalStockoutsCount -
        baseline.summary.criticalStockoutsCount
    );
  });
});
