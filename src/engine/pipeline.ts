import type { PipelineResult, SimulationState } from '@/types/supply-chain';
import { computeStockoutForecasts } from '@/engine/forecast';
import { computeExpiryProjections } from '@/engine/expiry';
import { computeTransferProposals } from '@/engine/redistribution';
import { computeProcurementRecommendations } from '@/engine/procurement';

/**
 * Executes the complete deterministic Medicine Continuity Engine pipeline:
 * forecast -> expiry -> redistribution -> procurement -> summary KPIs.
 * Never mutates the input SimulationState.
 */
export function runContinuityPipeline(state: SimulationState): PipelineResult {
  const forecasts = computeStockoutForecasts(state);
  const expiryProjections = computeExpiryProjections(state, forecasts);
  const transferProposals = computeTransferProposals(
    state,
    forecasts,
    expiryProjections
  );
  const procurementRecommendations = computeProcurementRecommendations(
    state,
    forecasts,
    transferProposals
  );

  const criticalStockoutsCount = forecasts.filter(
    (f) => f.riskLevel === 'critical'
  ).length;

  const totalExpiringUnitsAtRisk = Number(
    expiryProjections
      .reduce((sum, p) => sum + p.excessUnitsAtRisk, 0)
      .toFixed(2)
  );

  const expiringUnitsSavedByProposals = transferProposals.reduce(
    (sum, t) => sum + t.expiryUnitsSaved,
    0
  );

  const totalProposedTransferUnits = transferProposals.reduce(
    (sum, t) => sum + t.quantity,
    0
  );

  const totalApprovedTransferUnits = transferProposals
    .filter((t) => t.status === 'approved')
    .reduce((sum, t) => sum + t.quantity, 0);

  const totalProcurementGapUnits = procurementRecommendations.reduce(
    (sum, r) => sum + r.recommendedOrderQty,
    0
  );

  return {
    forecasts,
    expiryProjections,
    transferProposals,
    procurementRecommendations,
    summary: {
      criticalStockoutsCount,
      totalExpiringUnitsAtRisk,
      expiringUnitsSavedByProposals,
      totalProposedTransferUnits,
      totalApprovedTransferUnits,
      totalProcurementGapUnits,
    },
  };
}
