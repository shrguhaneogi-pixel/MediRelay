import { describe, expect, it } from 'vitest';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import { computeStockoutForecasts } from '@/engine/forecast';
import type { SimulationState } from '@/types/supply-chain';

describe('computeStockoutForecasts', () => {
  it('computes Facility A Medicine X as 4.0 days runway and critical', () => {
    const forecasts = computeStockoutForecasts(CHALLENGE_BASELINE_STATE);
    const facAMedX = forecasts.find(
      (f) => f.facilityId === 'FAC-A' && f.medicineId === 'MED-X'
    );

    expect(facAMedX).toBeDefined();
    expect(facAMedX?.usableStock).toBe(5);
    expect(facAMedX?.weightedDailyDemand).toBe(1.25);
    expect(facAMedX?.daysOfStock).toBe(4);
    expect(facAMedX?.riskLevel).toBe('critical');
    expect(facAMedX?.stockoutBeforeReplenishment).toBe(true);
  });

  it('handles zero demand without NaN or Infinity', () => {
    const state: SimulationState = {
      ...CHALLENGE_BASELINE_STATE,
      consumptionProfiles: CHALLENGE_BASELINE_STATE.consumptionProfiles.map(
        (p) =>
          p.facilityId === 'FAC-A' && p.medicineId === 'MED-X'
            ? { ...p, avgDailyConsumption7d: 0, avgDailyConsumption30d: 0 }
            : p
      ),
    };

    const forecasts = computeStockoutForecasts(state);
    const facAMedX = forecasts.find(
      (f) => f.facilityId === 'FAC-A' && f.medicineId === 'MED-X'
    );

    expect(facAMedX?.weightedDailyDemand).toBe(0);
    expect(facAMedX?.daysOfStock).toBeNull();
    expect(facAMedX?.riskLevel).toBe('healthy');
    expect(facAMedX?.stockoutBeforeReplenishment).toBe(false);
  });

  it('excludes already-expired batches from usableStock', () => {
    const state: SimulationState = {
      ...CHALLENGE_BASELINE_STATE,
      batches: [
        ...CHALLENGE_BASELINE_STATE.batches,
        {
          id: 'BAT-EXPIRED',
          batchNumber: 'EXP-01',
          facilityId: 'FAC-A',
          medicineId: 'MED-X',
          quantity: 50,
          expiryDaysFromNow: 0,
          receivedDaysAgo: 100,
        },
      ],
    };

    const forecasts = computeStockoutForecasts(state);
    const facAMedX = forecasts.find(
      (f) => f.facilityId === 'FAC-A' && f.medicineId === 'MED-X'
    );

    expect(facAMedX?.usableStock).toBe(5);
    expect(facAMedX?.expiredStock).toBe(50);
  });
});
