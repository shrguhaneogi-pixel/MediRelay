import { describe, expect, it } from 'vitest';
import { runContinuityPipeline } from '@/engine';
import { buildSimulationStateFromDataset, parseFacilityCsv } from '@/lib/ingestion';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';

describe('Challenge 3x3 benchmark scenario via CSV ingestion & boundary guards', () => {
  it('ingests the exact 3-facility x 3-medicine CSV and predicts FAC-A MED-X 4d stockout + FAC-B -> FAC-A transfer', () => {
    const csv = [
      'facilityId,name,medicineId,medicineName,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired',
      'FAC-A,Facility A,MED-X,Medicine X,5,1.25,10,45,false',
      'FAC-A,Facility A,MED-Y,Medicine Y,80,1.5,12,22,false',
      'FAC-A,Facility A,MED-Z,Medicine Z,20,1.5,8,75,false',
      'FAC-B,Facility B,MED-X,Medicine X,100,2.0,10,18,false',
      'FAC-B,Facility B,MED-Y,Medicine Y,10,2.0,12,50,false',
      'FAC-B,Facility B,MED-Z,Medicine Z,15,2.5,8,35,false',
      'FAC-C,Facility C,MED-X,Medicine X,20,1.0,10,60,false',
      'FAC-C,Facility C,MED-Y,Medicine Y,15,1.5,12,40,false',
      'FAC-C,Facility C,MED-Z,Medicine Z,120,1.8,8,25,false',
    ].join('\n');

    const parsed = parseFacilityCsv(csv);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const state = buildSimulationStateFromDataset('Challenge 3x3 CSV', parsed.data);
    expect(state.facilities).toHaveLength(3);

    const result = runContinuityPipeline(state);

    const facAMedX = result.forecasts.find(
      (f) => f.facilityId === 'FAC-A' && f.medicineId === 'MED-X'
    );
    expect(facAMedX).toBeDefined();
    expect(facAMedX?.usableStock).toBe(5);
    expect(facAMedX?.daysOfStock).toBe(4);
    expect(facAMedX?.riskLevel).toBe('critical');

    const facBMedXExpiry = result.expiryProjections.find(
      (p) => p.facilityId === 'FAC-B' && p.medicineId === 'MED-X'
    );
    expect(facBMedXExpiry).toBeDefined();
    expect(facBMedXExpiry?.excessUnitsAtRisk).toBeGreaterThan(0);

    const transferBtoA = result.transferProposals.find(
      (t) =>
        t.medicineId === 'MED-X' &&
        t.fromFacilityId === 'FAC-B' &&
        t.toFacilityId === 'FAC-A'
    );
    expect(transferBtoA).toBeDefined();
    expect(transferBtoA?.quantity).toBeGreaterThan(0);
    expect(transferBtoA?.expiryUnitsSaved).toBeGreaterThan(0);
  });

  it('handles zero consumption, expired stock, and shelf-life < transit+buffer without NaN or division by zero', () => {
    const edgeState = {
      ...CHALLENGE_BASELINE_STATE,
      batches: [
        {
          id: 'BAT-EXP',
          batchNumber: 'EXP-01',
          facilityId: 'FAC-A',
          medicineId: 'MED-X',
          quantity: 50,
          expiryDaysFromNow: 0,
          receivedDaysAgo: 90,
        },
        {
          id: 'BAT-SHORT',
          batchNumber: 'SHORT-01',
          facilityId: 'FAC-B',
          medicineId: 'MED-X',
          quantity: 200,
          expiryDaysFromNow: 4,
          receivedDaysAgo: 86,
        },
      ],
      consumptionProfiles: [
        {
          facilityId: 'FAC-A',
          medicineId: 'MED-X',
          avgDailyConsumption7d: 0,
          avgDailyConsumption30d: 0,
          safetyStockDays: 7,
          historicalDailyUsage: Array.from({ length: 14 }, () => 0),
        },
        {
          facilityId: 'FAC-B',
          medicineId: 'MED-X',
          avgDailyConsumption7d: 1,
          avgDailyConsumption30d: 1,
          safetyStockDays: 5,
          historicalDailyUsage: Array.from({ length: 14 }, () => 1),
        },
      ],
    };

    const result = runContinuityPipeline(edgeState);
    const facA = result.forecasts.find(
      (f) => f.facilityId === 'FAC-A' && f.medicineId === 'MED-X'
    );
    expect(facA?.usableStock).toBe(0);
    expect(facA?.expiredStock).toBe(50);
    expect(facA?.daysOfStock).toBeNull();
    expect(facA?.riskLevel).toBe('healthy');

    // Shelf life on arrival (4 - 1 = 3d) < minimumUsableBufferDays (7d), so no transfer proposed
    const shortTransfer = result.transferProposals.find(
      (t) => t.batchId === 'BAT-SHORT'
    );
    expect(shortTransfer).toBeUndefined();
  });
});
