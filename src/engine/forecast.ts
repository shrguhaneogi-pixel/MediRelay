import type {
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
 */
export function computeStockoutForecasts(
  state: SimulationState
): StockoutForecast[] {
  const forecasts: StockoutForecast[] = [];
  const demandMultiplier = Math.max(0, state.modifiers.demandMultiplier);
  const extraLeadTimeDays = Math.max(0, state.modifiers.extraLeadTimeDays);

  for (const facility of state.facilities) {
    for (const medicine of state.medicines) {
      const profile = state.consumptionProfiles.find(
        (p) => p.facilityId === facility.id && p.medicineId === medicine.id
      );

      const base7d = profile ? profile.avgDailyConsumption7d : 0;
      const base30d = profile ? profile.avgDailyConsumption30d : 0;
      const safetyStockDays = profile ? profile.safetyStockDays : 0;

      const weightedDailyDemand = Number(
        ((0.6 * base7d + 0.4 * base30d) * demandMultiplier).toFixed(4)
      );

      let usableStock = 0;
      let expiredStock = 0;

      for (const batch of state.batches) {
        if (batch.facilityId === facility.id && batch.medicineId === medicine.id) {
          if (batch.expiryDaysFromNow > 0) {
            usableStock += batch.quantity;
          } else {
            expiredStock += batch.quantity;
          }
        }
      }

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
