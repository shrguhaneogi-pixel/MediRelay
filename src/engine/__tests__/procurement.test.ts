import { describe, expect, it } from 'vitest';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import { computeStockoutForecasts } from '@/engine/forecast';
import { computeExpiryProjections } from '@/engine/expiry';
import { computeTransferProposals } from '@/engine/redistribution';
import { computeProcurementRecommendations } from '@/engine/procurement';
import type { SimulationState } from '@/types/supply-chain';

describe('computeProcurementRecommendations', () => {
  it('only deducts APPROVED incoming transfers from recommendedOrderQty', () => {
    const forecasts = computeStockoutForecasts(CHALLENGE_BASELINE_STATE);
    const expiry = computeExpiryProjections(CHALLENGE_BASELINE_STATE, forecasts);
    const proposals = computeTransferProposals(
      CHALLENGE_BASELINE_STATE,
      forecasts,
      expiry
    );

    const unapprovedRecs = computeProcurementRecommendations(
      CHALLENGE_BASELINE_STATE,
      forecasts,
      proposals
    );
    const facAMedXUnapproved = unapprovedRecs.find(
      (r) => r.facilityId === 'FAC-A' && r.medicineId === 'MED-X'
    );
    expect(facAMedXUnapproved?.confirmedIncomingTransfers).toBe(0);

    const medXProposal = proposals.find(
      (p) => p.medicineId === 'MED-X' && p.toFacilityId === 'FAC-A'
    );
    expect(medXProposal).toBeDefined();

    const approvedState: SimulationState = {
      ...CHALLENGE_BASELINE_STATE,
      approvedTransferIds: medXProposal ? [medXProposal.id] : [],
    };
    const approvedProposals = computeTransferProposals(
      approvedState,
      forecasts,
      expiry
    );
    const approvedRecs = computeProcurementRecommendations(
      approvedState,
      forecasts,
      approvedProposals
    );
    const facAMedXApproved = approvedRecs.find(
      (r) => r.facilityId === 'FAC-A' && r.medicineId === 'MED-X'
    );

    expect(facAMedXApproved?.confirmedIncomingTransfers).toBe(
      medXProposal?.quantity ?? 0
    );
  });
});
