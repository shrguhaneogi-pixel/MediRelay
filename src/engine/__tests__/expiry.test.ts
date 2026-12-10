import { describe, expect, it } from 'vitest';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import { computeStockoutForecasts } from '@/engine/forecast';
import { computeExpiryProjections } from '@/engine/expiry';
import type { SimulationState } from '@/types/supply-chain';

describe('computeExpiryProjections', () => {
  it('identifies 24 excess units at risk on Facility B Medicine X 18-day batch', () => {
    const forecasts = computeStockoutForecasts(CHALLENGE_BASELINE_STATE);
    const projections = computeExpiryProjections(
      CHALLENGE_BASELINE_STATE,
      forecasts
    );

    const facBMedX18 = projections.find((p) => p.batchId === 'BAT-X-B1');
    expect(facBMedX18).toBeDefined();
    expect(facBMedX18?.quantity).toBe(60);
    expect(facBMedX18?.projectedConsumedBeforeExpiry).toBe(36);
    expect(facBMedX18?.excessUnitsAtRisk).toBe(24);
    expect(facBMedX18?.isExpired).toBe(false);
  });

  it('marks batches with expiryDaysFromNow <= 0 as expired with 0 excessUnitsAtRisk', () => {
    const state: SimulationState = {
      ...CHALLENGE_BASELINE_STATE,
      batches: [
        ...CHALLENGE_BASELINE_STATE.batches,
        {
          id: 'BAT-EXP-TEST',
          batchNumber: 'EXP-TEST',
          facilityId: 'FAC-C',
          medicineId: 'MED-Y',
          quantity: 12,
          expiryDaysFromNow: -2,
          receivedDaysAgo: 90,
        },
      ],
    };

    const forecasts = computeStockoutForecasts(state);
    const projections = computeExpiryProjections(state, forecasts);
    const expired = projections.find((p) => p.batchId === 'BAT-EXP-TEST');

    expect(expired?.isExpired).toBe(true);
    expect(expired?.projectedConsumedBeforeExpiry).toBe(0);
    expect(expired?.excessUnitsAtRisk).toBe(0);
  });
});
