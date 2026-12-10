import { describe, expect, it } from 'vitest';
import { parseFacilityCsv, parseFacilityJson } from '@/lib/ingestion';

describe('facility ingestion', () => {
  it('parses valid RFC-4180 CSV with quoted fields and embedded commas', () => {
    const csv = [
      'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired',
      'FAC-A,"Facility A, North ""Hub"" Clinic",450,25,7,60,false',
      'FAC-B,"Facility B, Central Depot",1200,40,10,45,true',
    ].join('\r\n');

    const result = parseFacilityCsv(csv);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toHaveLength(2);
      expect(result.data[0]).toEqual({
        facilityId: 'FAC-A',
        name: 'Facility A, North "Hub" Clinic',
        currentStock: 450,
        dailyDemand: 25,
        leadTimeDays: 7,
        expiryDays: 60,
        coldChainRequired: false,
      });
      expect(result.data[1]?.coldChainRequired).toBe(true);
    }
  });

  it('returns row-specific Zod errors for malformed CSV rows', () => {
    const csv = [
      'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired',
      'FAC-A,North Clinic,-10,25,7,60,false',
      ',Missing ID,100,abc,7,60,maybe',
    ].join('\n');

    const result = parseFacilityCsv(csv);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((e) => e.row === 1 && e.field === 'currentStock')).toBe(true);
      expect(result.errors.some((e) => e.row === 2 && e.field === 'facilityId')).toBe(true);
      expect(result.errors.some((e) => e.row === 2 && e.field === 'dailyDemand')).toBe(true);
      expect(result.errors.some((e) => e.row === 2 && e.field === 'coldChainRequired')).toBe(true);
    }
  });

  it('parses valid JSON array and rejects invalid JSON rows with row numbers', () => {
    const validJson = JSON.stringify([
      {
        facilityId: 'FAC-C',
        name: 'East Coastal Hospital',
        currentStock: 300,
        dailyDemand: 15,
        leadTimeDays: 5,
        expiryDays: 30,
        coldChainRequired: true,
      },
    ]);

    const okRes = parseFacilityJson(validJson);
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.data).toHaveLength(1);
      expect(okRes.data[0]?.facilityId).toBe('FAC-C');
    }

    const badJson = JSON.stringify([
      {
        facilityId: 'FAC-C',
        name: '',
        currentStock: -5,
        dailyDemand: 15,
        leadTimeDays: 5,
        expiryDays: 30,
        coldChainRequired: 'yes',
      },
    ]);

    const errRes = parseFacilityJson(badJson);
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) {
      expect(errRes.errors.some((e) => e.row === 1 && e.field === 'name')).toBe(true);
      expect(errRes.errors.some((e) => e.row === 1 && e.field === 'currentStock')).toBe(true);
      expect(errRes.errors.some((e) => e.row === 1 && e.field === 'coldChainRequired')).toBe(true);
    }
  });
});
