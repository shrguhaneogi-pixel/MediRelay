import type {
  BatchExpiryProjection,
  SimulationState,
  StockoutForecast,
  TransferProposal,
} from '@/types/supply-chain';

/**
 * Deterministic inter-facility FEFO redistribution solver.
 * Prioritizes expiring-before-use batches, enforces donor safety floors,
 * and respects cold-chain and minimum usable shelf-life constraints.
 */
export function computeTransferProposals(
  state: SimulationState,
  forecasts: StockoutForecast[],
  expiryProjections: BatchExpiryProjection[]
): TransferProposal[] {
  const proposals: TransferProposal[] = [];
  const extraTransitDays = Math.max(0, state.modifiers.extraTransitDays);
  const shockPercent = Math.min(
    80,
    Math.max(0, state.modifiers.donorStockShockPercent)
  );
  const shockFactor = 1 - shockPercent / 100;

  const facilityMap = new Map(state.facilities.map((f) => [f.id, f]));
  const approvedSet = new Set(state.approvedTransferIds);

  for (const medicine of state.medicines) {
    const medForecasts = forecasts.filter((f) => f.medicineId === medicine.id);

    const recipients = medForecasts
      .filter((f) => f.riskLevel === 'critical' || f.riskLevel === 'warning')
      .map((f) => {
        const profile = state.consumptionProfiles.find(
          (p) => p.facilityId === f.facilityId && p.medicineId === medicine.id
        );
        const safetyStockDays = profile ? profile.safetyStockDays : 0;
        const targetUnits = Math.ceil(
          f.weightedDailyDemand * (f.effectiveLeadTimeDays + safetyStockDays)
        );
        const need = Math.max(0, targetUnits - f.usableStock);
        return { forecast: f, need };
      })
      .filter((r) => r.need > 0)
      .sort((a, b) => {
        const docA = a.forecast.daysOfStock ?? Number.POSITIVE_INFINITY;
        const docB = b.forecast.daysOfStock ?? Number.POSITIVE_INFINITY;
        if (docA !== docB) {
          return docA - docB;
        }
        return a.forecast.facilityId.localeCompare(b.forecast.facilityId);
      });

    if (recipients.length === 0) {
      continue;
    }

    const donorFacilityState = new Map<
      string,
      { remainingStock: number; safetyFloor: number }
    >();

    for (const f of medForecasts) {
      if (f.riskLevel !== 'healthy') {
        continue;
      }
      const profile = state.consumptionProfiles.find(
        (p) => p.facilityId === f.facilityId && p.medicineId === medicine.id
      );
      const safetyStockDays = profile ? profile.safetyStockDays : 0;
      const safetyFloor = Math.ceil(f.weightedDailyDemand * safetyStockDays);
      const effectiveUsable = Math.floor(f.usableStock * shockFactor);
      if (effectiveUsable > safetyFloor) {
        donorFacilityState.set(f.facilityId, {
          remainingStock: effectiveUsable,
          safetyFloor,
        });
      }
    }

    const donorBatches = state.batches
      .filter(
        (b) =>
          b.medicineId === medicine.id &&
          b.expiryDaysFromNow > 0 &&
          donorFacilityState.has(b.facilityId)
      )
      .map((b) => {
        const proj = expiryProjections.find((p) => p.batchId === b.id);
        const excessAtRisk = proj ? proj.excessUnitsAtRisk : 0;
        return {
          batch: b,
          excessAtRisk,
          remainingBatchQty: Math.floor(b.quantity * shockFactor),
        };
      })
      .filter((entry) => entry.remainingBatchQty > 0)
      .sort((a, b) => {
        const aExpiring = a.excessAtRisk > 0 ? 1 : 0;
        const bExpiring = b.excessAtRisk > 0 ? 1 : 0;
        if (aExpiring !== bExpiring) {
          return bExpiring - aExpiring;
        }
        if (a.batch.expiryDaysFromNow !== b.batch.expiryDaysFromNow) {
          return a.batch.expiryDaysFromNow - b.batch.expiryDaysFromNow;
        }
        return a.batch.id.localeCompare(b.batch.id);
      });

    for (const recipient of recipients) {
      let needRemaining = recipient.need;
      const toFacility = facilityMap.get(recipient.forecast.facilityId);
      if (!toFacility) {
        continue;
      }

      for (const donorEntry of donorBatches) {
        if (needRemaining <= 0) {
          break;
        }
        if (donorEntry.remainingBatchQty <= 0) {
          continue;
        }

        const fromFacilityId = donorEntry.batch.facilityId;
        if (fromFacilityId === toFacility.id) {
          continue;
        }

        const fromFacility = facilityMap.get(fromFacilityId);
        const facilityBudget = donorFacilityState.get(fromFacilityId);
        if (!fromFacility || !facilityBudget) {
          continue;
        }

        const route = state.transitRoutes.find(
          (r) =>
            r.fromFacilityId === fromFacilityId &&
            r.toFacilityId === toFacility.id
        );
        if (!route) {
          continue;
        }

        if (
          medicine.requiresColdChain &&
          (!route.coldChainSupported ||
            !fromFacility.coldChainCapable ||
            !toFacility.coldChainCapable)
        ) {
          continue;
        }

        const transitDays = route.transitDays + extraTransitDays;
        const remainingShelfLifeOnArrivalDays =
          donorEntry.batch.expiryDaysFromNow - transitDays;
        if (
          remainingShelfLifeOnArrivalDays < medicine.minimumUsableBufferDays
        ) {
          continue;
        }

        const facilitySurplus =
          facilityBudget.remainingStock - facilityBudget.safetyFloor;
        if (facilitySurplus <= 0) {
          continue;
        }

        const transferQty = Math.min(
          needRemaining,
          donorEntry.remainingBatchQty,
          facilitySurplus
        );
        if (transferQty <= 0) {
          continue;
        }

        donorEntry.remainingBatchQty -= transferQty;
        facilityBudget.remainingStock -= transferQty;
        needRemaining -= transferQty;

        const expiryUnitsSaved = Math.min(
          transferQty,
          Math.floor(donorEntry.excessAtRisk)
        );
        donorEntry.excessAtRisk = Math.max(
          0,
          donorEntry.excessAtRisk - expiryUnitsSaved
        );

        const criticalityBonus =
          recipient.forecast.riskLevel === 'critical' ? 100 : 50;
        const expiryBonus = expiryUnitsSaved > 0 ? 40 : 0;
        const priorityScore = Number(
          (criticalityBonus + expiryBonus + transferQty * 0.5).toFixed(2)
        );

        const id = `TX-${medicine.id}-${donorEntry.batch.id}-${toFacility.id}`;
        const status = approvedSet.has(id) ? 'approved' : 'proposed';

        const rationaleFacts: string[] = [
          `Recipient ${toFacility.code} is ${recipient.forecast.riskLevel.toUpperCase()} (${recipient.forecast.daysOfStock ?? 0}d cover).`,
          `Donor ${fromFacility.code} retains ${facilityBudget.remainingStock} units (safety floor ${facilityBudget.safetyFloor}).`,
          `Transit ${transitDays}d leaves ${remainingShelfLifeOnArrivalDays}d shelf life on arrival.`,
        ];
        if (expiryUnitsSaved > 0) {
          rationaleFacts.push(
            `Saves ${expiryUnitsSaved} units from projected FEFO expiry waste.`
          );
        }

        proposals.push({
          id,
          medicineId: medicine.id,
          batchId: donorEntry.batch.id,
          fromFacilityId,
          toFacilityId: toFacility.id,
          quantity: transferQty,
          transitDays,
          remainingShelfLifeOnArrivalDays,
          donorSafetyStockFloor: facilityBudget.safetyFloor,
          donorRemainingAfterTransfer: facilityBudget.remainingStock,
          expiryUnitsSaved,
          priorityScore,
          status,
          requiresColdChain: medicine.requiresColdChain,
          rationaleFacts,
        });
      }
    }
  }

  return proposals.sort((a, b) => {
    if (a.priorityScore !== b.priorityScore) {
      return b.priorityScore - a.priorityScore;
    }
    return a.id.localeCompare(b.id);
  });
}
