import { describe, expect, it } from 'vitest';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';

function sumBatches(facilityId: string, medicineId: string): number {
  return CHALLENGE_BASELINE_STATE.batches
    .filter((b) => b.facilityId === facilityId && b.medicineId === medicineId)
    .reduce((sum, b) => sum + b.quantity, 0);
}

describe('CHALLENGE_BASELINE_STATE', () => {
  it('matches exact Medicine X batch totals per facility', () => {
    expect(sumBatches('FAC-A', 'MED-X')).toBe(5);
    expect(sumBatches('FAC-B', 'MED-X')).toBe(100);
    expect(sumBatches('FAC-C', 'MED-X')).toBe(20);
  });

  it('matches exact Medicine Y batch totals per facility', () => {
    expect(sumBatches('FAC-A', 'MED-Y')).toBe(80);
    expect(sumBatches('FAC-B', 'MED-Y')).toBe(10);
    expect(sumBatches('FAC-C', 'MED-Y')).toBe(15);
  });

  it('matches exact Medicine Z batch totals per facility', () => {
    expect(sumBatches('FAC-A', 'MED-Z')).toBe(20);
    expect(sumBatches('FAC-B', 'MED-Z')).toBe(15);
    expect(sumBatches('FAC-C', 'MED-Z')).toBe(120);
  });

  it('matches exact Insulin Glargine batch totals per facility', () => {
    expect(sumBatches('FAC-A', 'MED-INS')).toBe(12);
    expect(sumBatches('FAC-B', 'MED-INS')).toBe(65);
    expect(sumBatches('FAC-C', 'MED-INS')).toBe(8);
  });

  it('maintains referential integrity across batches, profiles, routes, and POs', () => {
    const facilityIds = new Set(
      CHALLENGE_BASELINE_STATE.facilities.map((f) => f.id)
    );
    const medicineIds = new Set(
      CHALLENGE_BASELINE_STATE.medicines.map((m) => m.id)
    );

    for (const batch of CHALLENGE_BASELINE_STATE.batches) {
      expect(facilityIds.has(batch.facilityId)).toBe(true);
      expect(medicineIds.has(batch.medicineId)).toBe(true);
    }

    for (const profile of CHALLENGE_BASELINE_STATE.consumptionProfiles) {
      expect(facilityIds.has(profile.facilityId)).toBe(true);
      expect(medicineIds.has(profile.medicineId)).toBe(true);
      expect(profile.historicalDailyUsage.length).toBeGreaterThanOrEqual(14);
    }

    for (const route of CHALLENGE_BASELINE_STATE.transitRoutes) {
      expect(facilityIds.has(route.fromFacilityId)).toBe(true);
      expect(facilityIds.has(route.toFacilityId)).toBe(true);
    }

    for (const po of CHALLENGE_BASELINE_STATE.purchaseOrders) {
      expect(facilityIds.has(po.facilityId)).toBe(true);
      expect(medicineIds.has(po.medicineId)).toBe(true);
    }
  });
});
