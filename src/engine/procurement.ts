import { pairKey } from '@/engine/keys';
import type {
  ConsumptionProfile,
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

  const profileMap = new Map<string, ConsumptionProfile>();
  for (const profile of state.consumptionProfiles) {
    profileMap.set(pairKey(profile.facilityId, profile.medicineId), profile);
  }

  const approvedIncomingMap = new Map<string, number>();
  for (const transfer of transferProposals) {
    if (transfer.status !== 'approved') {
      continue;
    }
    const key = pairKey(transfer.toFacilityId, transfer.medicineId);
    approvedIncomingMap.set(
      key,
      (approvedIncomingMap.get(key) ?? 0) + transfer.quantity
    );
  }

  const existingPoMap = new Map<string, number>();
  for (const po of state.purchaseOrders) {
    const key = pairKey(po.facilityId, po.medicineId);
    existingPoMap.set(key, (existingPoMap.get(key) ?? 0) + po.quantity);
  }

  for (const forecast of forecasts) {
    const key = pairKey(forecast.facilityId, forecast.medicineId);
    const profile = profileMap.get(key);
    const safetyStockDays = profile ? profile.safetyStockDays : 0;

    const safetyStockUnits = Math.ceil(
      forecast.weightedDailyDemand * safetyStockDays
    );
    const targetStockForLeadTime = Math.ceil(
      forecast.weightedDailyDemand * forecast.effectiveLeadTimeDays +
        safetyStockUnits
    );

    const confirmedIncomingTransfers = approvedIncomingMap.get(key) ?? 0;
    const existingPurchaseOrders = existingPoMap.get(key) ?? 0;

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
