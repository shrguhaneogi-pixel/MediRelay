import type {
  ProcurementRecommendation,
  SimulationState,
  StockoutForecast,
  TransferProposal,
} from '@/types/supply-chain';

/**
 * Evaluates post-redistribution inventory positions and generates
 * deterministic supplier procurement recommendations.
 * Only APPROVED incoming transfers reduce procurement quantities.
 */
export function computeProcurementRecommendations(
  state: SimulationState,
  forecasts: StockoutForecast[],
  transferProposals: TransferProposal[]
): ProcurementRecommendation[] {
  const recommendations: ProcurementRecommendation[] = [];

  for (const forecast of forecasts) {
    const profile = state.consumptionProfiles.find(
      (p) =>
        p.facilityId === forecast.facilityId &&
        p.medicineId === forecast.medicineId
    );
    const safetyStockDays = profile ? profile.safetyStockDays : 0;

    const safetyStockUnits = Math.ceil(
      forecast.weightedDailyDemand * safetyStockDays
    );
    const targetStockForLeadTime = Math.ceil(
      forecast.weightedDailyDemand * forecast.effectiveLeadTimeDays +
        safetyStockUnits
    );

    const confirmedIncomingTransfers = transferProposals
      .filter(
        (t) =>
          t.toFacilityId === forecast.facilityId &&
          t.medicineId === forecast.medicineId &&
          t.status === 'approved'
      )
      .reduce((sum, t) => sum + t.quantity, 0);

    const existingPurchaseOrders = state.purchaseOrders
      .filter(
        (po) =>
          po.facilityId === forecast.facilityId &&
          po.medicineId === forecast.medicineId
      )
      .reduce((sum, po) => sum + po.quantity, 0);

    const netPosition =
      forecast.usableStock +
      confirmedIncomingTransfers +
      existingPurchaseOrders;

    const recommendedOrderQty = Math.max(
      0,
      targetStockForLeadTime - netPosition
    );

    recommendations.push({
      facilityId: forecast.facilityId,
      medicineId: forecast.medicineId,
      targetStockForLeadTime,
      safetyStockUnits,
      usableCurrentStock: forecast.usableStock,
      confirmedIncomingTransfers,
      existingPurchaseOrders,
      recommendedOrderQty,
      urgency: forecast.riskLevel,
      effectiveLeadTimeDays: forecast.effectiveLeadTimeDays,
    });
  }

  return recommendations;
}
