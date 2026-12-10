import { pairKey } from '@/engine/keys';
import type {
  ConsumptionProfile,
  RiskLevel,
  SimulationState,
  StockoutForecast,
} from '@/types/supply-chain';

/**
 * Classifies continuity risk based on Days of Cover (DoC) relative to
 * effective supplier lead time and safety stock buffer.
 */
function classifyRisk(
  daysOfStock: number | null,
  effectiveLeadTimeDays: number,
  safetyStockDays: number
): RiskLevel {
  if (daysOfStock === null) {
    return 'healthy';
  }
  if (daysOfStock <= 5 || daysOfStock < effectiveLeadTimeDays * 0.5) {
    return 'critical';
  }
  if (daysOfStock < effectiveLeadTimeDays + safetyStockDays) {
    return 'warning';
  }
  return 'healthy';
}

/**
 * Computes deterministic stockout runway forecasts for every (facility, medicine) pair.
 * Indexed by (facilityId, medicineId) for O(F * M + P + B) complexity.
 */
export function computeStockoutForecasts(
  state: SimulationState
): StockoutForecast[] {
  const forecasts: StockoutForecast[] = [];
  const demandMultiplier = Math.max(0, state.modifiers.demandMultiplier);
  const extraLeadTimeDays = Math.max(0, state.modifiers.extraLeadTimeDays);

  const profileMap = new Map<string, ConsumptionProfile>();
  for (const profile of state.consumptionProfiles) {
    profileMap.set(pairKey(profile.facilityId, profile.medicineId), profile);
  }

  const batchTotalsMap = new Map<
    string,
    { usableStock: number; expiredStock: number }
  >();
  for (const batch of state.batches) {
    const key = pairKey(batch.facilityId, batch.medicineId);
    const current = batchTotalsMap.get(key) ?? {
      usableStock: 0,
      expiredStock: 0,
    };
    if (batch.expiryDaysFromNow > 0) {
      current.usableStock += batch.quantity;
    } else {
      current.expiredStock += batch.quantity;
    }
    batchTotalsMap.set(key, current);
  }

  for (const facility of state.facilities) {
    for (const medicine of state.medicines) {
      const key = pairKey(facility.id, medicine.id);
      const profile = profileMap.get(key);

      const base7d = profile ? profile.avgDailyConsumption7d : 0;
      const base30d = profile ? profile.avgDailyConsumption30d : 0;
      const safetyStockDays = profile ? profile.safetyStockDays : 0;

      const weightedDailyDemand = Number(
        ((0.6 * base7d + 0.4 * base30d) * demandMultiplier).toFixed(4)
      );

      const stockTotals = batchTotalsMap.get(key);
      const usableStock = stockTotals?.usableStock ?? 0;
      const expiredStock = stockTotals?.expiredStock ?? 0;

      const daysOfStock =
        weightedDailyDemand > 0
          ? Number((usableStock / weightedDailyDemand).toFixed(2))
          : null;

      const effectiveLeadTimeDays =
        medicine.defaultLeadTimeDays + extraLeadTimeDays;

      const stockoutBeforeReplenishment =
        daysOfStock !== null && daysOfStock < effectiveLeadTimeDays;

      const riskLevel = classifyRisk(
        daysOfStock,
        effectiveLeadTimeDays,
        safetyStockDays
      );

      forecasts.push({
        facilityId: facility.id,
        medicineId: medicine.id,
        usableStock,
        expiredStock,
        weightedDailyDemand,
        daysOfStock,
        effectiveLeadTimeDays,
        riskLevel,
        stockoutBeforeReplenishment,
      });
    }
  }

  return forecasts;
}
