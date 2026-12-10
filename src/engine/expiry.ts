import { pairKey } from '@/engine/keys';
import type {
  Batch,
  BatchExpiryProjection,
  SimulationState,
  StockoutForecast,
} from '@/types/supply-chain';

/**
 * Simulates batch-level FEFO (First-Expired, First-Out) consumption
 * and identifies excess units at risk of expiring before use.
 */
export function computeExpiryProjections(
  state: SimulationState,
  forecasts: StockoutForecast[]
): BatchExpiryProjection[] {
  const projections: BatchExpiryProjection[] = [];

  const forecastMap = new Map<string, StockoutForecast>();
  for (const forecast of forecasts) {
    forecastMap.set(pairKey(forecast.facilityId, forecast.medicineId), forecast);
  }

  const batchesByPair = new Map<string, Batch[]>();
  for (const batch of state.batches) {
    const key = pairKey(batch.facilityId, batch.medicineId);
    const list = batchesByPair.get(key);
    if (list) {
      list.push(batch);
    } else {
      batchesByPair.set(key, [batch]);
    }
  }

  for (const facility of state.facilities) {
    for (const medicine of state.medicines) {
      const key = pairKey(facility.id, medicine.id);
      const forecast = forecastMap.get(key);
      const weightedDailyDemand = forecast ? forecast.weightedDailyDemand : 0;

      const facilityBatches = (batchesByPair.get(key) ?? [])
        .slice()
        .sort((a, b) => {
          if (a.expiryDaysFromNow !== b.expiryDaysFromNow) {
            return a.expiryDaysFromNow - b.expiryDaysFromNow;
          }
          return a.id.localeCompare(b.id);
        });

      let cumulativeConsumed = 0;

      for (const batch of facilityBatches) {
        if (batch.expiryDaysFromNow <= 0) {
          projections.push({
            batchId: batch.id,
            batchNumber: batch.batchNumber,
            facilityId: batch.facilityId,
            medicineId: batch.medicineId,
            quantity: batch.quantity,
            expiryDaysFromNow: batch.expiryDaysFromNow,
            projectedConsumedBeforeExpiry: 0,
            excessUnitsAtRisk: 0,
            isExpired: true,
          });
          continue;
        }

        const totalDemandBeforeExpiry =
          weightedDailyDemand * batch.expiryDaysFromNow;
        const remainingDemandCapacity = Math.max(
          0,
          totalDemandBeforeExpiry - cumulativeConsumed
        );
        const projectedConsumedBeforeExpiry = Math.min(
          batch.quantity,
          Number(remainingDemandCapacity.toFixed(2))
        );
        const excessUnitsAtRisk = Math.max(
          0,
          Number((batch.quantity - projectedConsumedBeforeExpiry).toFixed(2))
        );

        cumulativeConsumed += projectedConsumedBeforeExpiry;

        projections.push({
          batchId: batch.id,
          batchNumber: batch.batchNumber,
          facilityId: batch.facilityId,
          medicineId: batch.medicineId,
          quantity: batch.quantity,
          expiryDaysFromNow: batch.expiryDaysFromNow,
          projectedConsumedBeforeExpiry,
          excessUnitsAtRisk,
          isExpired: false,
        });
      }
    }
  }

  return projections;
}
