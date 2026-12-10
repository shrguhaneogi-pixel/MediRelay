import { describe, expect, it } from 'vitest';
import {
  CHALLENGE_BASELINE_STATE,
  SCENARIO_PRESETS,
} from '@/data/scenarios';
import { runContinuityPipeline } from '@/engine';
import type { SimulationState } from '@/types/supply-chain';

describe('runContinuityPipeline', () => {
  it('is strictly deterministic and does not mutate input state', () => {
    const snapshotBefore = JSON.stringify(CHALLENGE_BASELINE_STATE);
    const result1 = runContinuityPipeline(CHALLENGE_BASELINE_STATE);
    const result2 = runContinuityPipeline(CHALLENGE_BASELINE_STATE);
    const snapshotAfter = JSON.stringify(CHALLENGE_BASELINE_STATE);

    expect(snapshotAfter).toBe(snapshotBefore);
    expect(JSON.stringify(result1)).toBe(JSON.stringify(result2));
  });

  it('produces valid summaries across all scenario presets', () => {
    for (const preset of SCENARIO_PRESETS) {
      const state: SimulationState = {
        ...CHALLENGE_BASELINE_STATE,
        scenarioId: preset.id,
        modifiers: preset.modifiers,
      };
      const result = runContinuityPipeline(state);

      expect(result.forecasts.length).toBe(
        state.facilities.length * state.medicines.length
      );
      expect(result.summary.criticalStockoutsCount).toBeGreaterThanOrEqual(0);
      expect(result.summary.totalExpiringUnitsAtRisk).toBeGreaterThanOrEqual(0);
      expect(result.summary.totalProposedTransferUnits).toBeGreaterThanOrEqual(0);
      expect(result.summary.totalProcurementGapUnits).toBeGreaterThanOrEqual(0);
    }
  });
});
