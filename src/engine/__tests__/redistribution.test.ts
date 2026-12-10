import { describe, expect, it } from 'vitest';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import { computeStockoutForecasts } from '@/engine/forecast';
import { computeExpiryProjections } from '@/engine/expiry';
import { computeTransferProposals } from '@/engine/redistribution';

describe('computeTransferProposals', () => {
  it('prioritizes expiring FEFO batch from FAC-B to FAC-A for MED-X and protects donor safety floor', () => {
    const forecasts = computeStockoutForecasts(CHALLENGE_BASELINE_STATE);
    const expiry = computeExpiryProjections(CHALLENGE_BASELINE_STATE, forecasts);
    const proposals = computeTransferProposals(
      CHALLENGE_BASELINE_STATE,
      forecasts,
      expiry
    );

    const medXTransfer = proposals.find(
      (p) =>
        p.medicineId === 'MED-X' &&
        p.fromFacilityId === 'FAC-B' &&
        p.toFacilityId === 'FAC-A'
    );

    expect(medXTransfer).toBeDefined();
    expect(medXTransfer?.batchId).toBe('BAT-X-B1');
    expect(medXTransfer?.donorRemainingAfterTransfer).toBeGreaterThanOrEqual(
      medXTransfer?.donorSafetyStockFloor ?? 0
    );
    expect(medXTransfer?.expiryUnitsSaved).toBeGreaterThan(0);
  });

  it('rejects Insulin Glargine 6-day batch when transit + minimumUsableBufferDays exceeds 6 days', () => {
    const forecasts = computeStockoutForecasts(CHALLENGE_BASELINE_STATE);
    const expiry = computeExpiryProjections(CHALLENGE_BASELINE_STATE, forecasts);
    const proposals = computeTransferProposals(
      CHALLENGE_BASELINE_STATE,
      forecasts,
      expiry
    );

    const insShortBatchToC = proposals.find(
      (p) =>
        p.medicineId === 'MED-INS' &&
        p.batchId === 'BAT-INS-B1' &&
        p.toFacilityId === 'FAC-C'
    );
    expect(insShortBatchToC).toBeUndefined();
  });

  it('never transfers cold-chain medicine over non-cold-chain routes', () => {
    const forecasts = computeStockoutForecasts(CHALLENGE_BASELINE_STATE);
    const expiry = computeExpiryProjections(CHALLENGE_BASELINE_STATE, forecasts);
    const proposals = computeTransferProposals(
      CHALLENGE_BASELINE_STATE,
      forecasts,
      expiry
    );

    for (const p of proposals) {
      if (p.requiresColdChain) {
        const route = CHALLENGE_BASELINE_STATE.transitRoutes.find(
          (r) =>
            r.fromFacilityId === p.fromFacilityId &&
            r.toFacilityId === p.toFacilityId
        );
        expect(route?.coldChainSupported).toBe(true);
      }
    }
  });
});
