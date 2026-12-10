import type {
  ScenarioPreset,
  SimulationState,
} from '@/types/supply-chain';

/**
 * Preconfigured stress-test scenario presets for the simulation controls.
 */
export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'challenge-baseline',
    name: 'Challenge Baseline',
    description:
      'Calibrated 3-facility baseline matching the core continuity challenge.',
    modifiers: {
      demandMultiplier: 1.0,
      extraTransitDays: 0,
      donorStockShockPercent: 0,
      extraLeadTimeDays: 0,
    },
  },
  {
    id: 'outbreak-surge',
    name: 'Outbreak Surge',
    description:
      '2.0x regional demand spike with +1d transit friction and +2d supplier lead time.',
    modifiers: {
      demandMultiplier: 2.0,
      extraTransitDays: 1,
      donorStockShockPercent: 0,
      extraLeadTimeDays: 2,
    },
  },
  {
    id: 'supply-disruption',
    name: 'Supply Disruption',
    description:
      '1.25x demand, +2d transit delay, 35% donor stock shock, and +5d lead time.',
    modifiers: {
      demandMultiplier: 1.25,
      extraTransitDays: 2,
      donorStockShockPercent: 35,
      extraLeadTimeDays: 5,
    },
  },
];

/**
 * Seeded Challenge Baseline state for MediRelay AI.
 * All batch quantities per facility and medicine sum verbatim to the challenge specification.
 */
export const CHALLENGE_BASELINE_STATE: SimulationState = {
  scenarioId: 'challenge-baseline',
  scenarioVersion: '1.0.0',
  referenceDate: '2026-12-09',
  facilities: [
    {
      id: 'FAC-A',
      code: 'FAC-A',
      name: 'Facility A — North District Clinic',
      region: 'Northern Sector',
      coldChainCapable: true,
      coordinates: { x: 20, y: 28 },
    },
    {
      id: 'FAC-B',
      code: 'FAC-B',
      name: 'Facility B — Central Regional Depot',
      region: 'Central Hub',
      coldChainCapable: true,
      coordinates: { x: 54, y: 68 },
    },
    {
      id: 'FAC-C',
      code: 'FAC-C',
      name: 'Facility C — East Coastal Hospital',
      region: 'Eastern Corridor',
      coldChainCapable: true,
      coordinates: { x: 82, y: 32 },
    },
  ],
  medicines: [
    {
      id: 'MED-X',
      code: 'MED-X',
      name: 'Amoxicillin 500mg (Medicine X)',
      category: 'Essential Antibiotic',
      unit: 'packs',
      requiresColdChain: false,
      minimumUsableBufferDays: 7,
      defaultLeadTimeDays: 10,
      unitCostUsd: 4.5,
      isChallengeCore: true,
    },
    {
      id: 'MED-Y',
      code: 'MED-Y',
      name: 'Amlodipine / ORS (Medicine Y)',
      category: 'Essential Antihypertensive / ORS',
      unit: 'packs',
      requiresColdChain: false,
      minimumUsableBufferDays: 7,
      defaultLeadTimeDays: 12,
      unitCostUsd: 3.2,
      isChallengeCore: true,
    },
    {
      id: 'MED-Z',
      code: 'MED-Z',
      name: 'Paracetamol 500mg (Medicine Z)',
      category: 'Essential Analgesic / Antipyretic',
      unit: 'packs',
      requiresColdChain: false,
      minimumUsableBufferDays: 7,
      defaultLeadTimeDays: 8,
      unitCostUsd: 1.8,
      isChallengeCore: true,
    },
    {
      id: 'MED-INS',
      code: 'MED-INS',
      name: 'Insulin Glargine 100U/mL',
      category: 'Cold-Chain Biologic',
      unit: 'vials',
      requiresColdChain: true,
      minimumUsableBufferDays: 5,
      defaultLeadTimeDays: 14,
      unitCostUsd: 18.0,
      isChallengeCore: false,
    },
  ],
  batches: [
    // Medicine X: FAC-A = 5, FAC-B = 100 (60 + 40), FAC-C = 20
    {
      id: 'BAT-X-A1',
      batchNumber: 'AMX-26A-01',
      facilityId: 'FAC-A',
      medicineId: 'MED-X',
      quantity: 5,
      expiryDaysFromNow: 45,
      receivedDaysAgo: 30,
    },
    {
      id: 'BAT-X-B1',
      batchNumber: 'AMX-26B-01',
      facilityId: 'FAC-B',
      medicineId: 'MED-X',
      quantity: 60,
      expiryDaysFromNow: 18,
      receivedDaysAgo: 72,
    },
    {
      id: 'BAT-X-B2',
      batchNumber: 'AMX-26B-02',
      facilityId: 'FAC-B',
      medicineId: 'MED-X',
      quantity: 40,
      expiryDaysFromNow: 90,
      receivedDaysAgo: 10,
    },
    {
      id: 'BAT-X-C1',
      batchNumber: 'AMX-26C-01',
      facilityId: 'FAC-C',
      medicineId: 'MED-X',
      quantity: 20,
      expiryDaysFromNow: 60,
      receivedDaysAgo: 25,
    },

    // Medicine Y: FAC-A = 80 (50 + 30), FAC-B = 10, FAC-C = 15
    {
      id: 'BAT-Y-A1',
      batchNumber: 'ORS-26A-01',
      facilityId: 'FAC-A',
      medicineId: 'MED-Y',
      quantity: 50,
      expiryDaysFromNow: 22,
      receivedDaysAgo: 68,
    },
    {
      id: 'BAT-Y-A2',
      batchNumber: 'ORS-26A-02',
      facilityId: 'FAC-A',
      medicineId: 'MED-Y',
      quantity: 30,
      expiryDaysFromNow: 120,
      receivedDaysAgo: 12,
    },
    {
      id: 'BAT-Y-B1',
      batchNumber: 'ORS-26B-01',
      facilityId: 'FAC-B',
      medicineId: 'MED-Y',
      quantity: 10,
      expiryDaysFromNow: 50,
      receivedDaysAgo: 40,
    },
    {
      id: 'BAT-Y-C1',
      batchNumber: 'ORS-26C-01',
      facilityId: 'FAC-C',
      medicineId: 'MED-Y',
      quantity: 15,
      expiryDaysFromNow: 40,
      receivedDaysAgo: 35,
    },

    // Medicine Z: FAC-A = 20, FAC-B = 15, FAC-C = 120 (70 + 50)
    {
      id: 'BAT-Z-A1',
      batchNumber: 'PCM-26A-01',
      facilityId: 'FAC-A',
      medicineId: 'MED-Z',
      quantity: 20,
      expiryDaysFromNow: 75,
      receivedDaysAgo: 20,
    },
    {
      id: 'BAT-Z-B1',
      batchNumber: 'PCM-26B-01',
      facilityId: 'FAC-B',
      medicineId: 'MED-Z',
      quantity: 15,
      expiryDaysFromNow: 35,
      receivedDaysAgo: 45,
    },
    {
      id: 'BAT-Z-C1',
      batchNumber: 'PCM-26C-01',
      facilityId: 'FAC-C',
      medicineId: 'MED-Z',
      quantity: 70,
      expiryDaysFromNow: 25,
      receivedDaysAgo: 65,
    },
    {
      id: 'BAT-Z-C2',
      batchNumber: 'PCM-26C-02',
      facilityId: 'FAC-C',
      medicineId: 'MED-Z',
      quantity: 50,
      expiryDaysFromNow: 110,
      receivedDaysAgo: 14,
    },

    // Insulin Glargine (Cold-Chain): FAC-A = 12, FAC-B = 65 (25 + 40), FAC-C = 8
    {
      id: 'BAT-INS-A1',
      batchNumber: 'INS-26A-01',
      facilityId: 'FAC-A',
      medicineId: 'MED-INS',
      quantity: 12,
      expiryDaysFromNow: 30,
      receivedDaysAgo: 18,
    },
    {
      id: 'BAT-INS-B1',
      batchNumber: 'INS-26B-01',
      facilityId: 'FAC-B',
      medicineId: 'MED-INS',
      quantity: 25,
      expiryDaysFromNow: 6,
      receivedDaysAgo: 54,
    },
    {
      id: 'BAT-INS-B2',
      batchNumber: 'INS-26B-02',
      facilityId: 'FAC-B',
      medicineId: 'MED-INS',
      quantity: 40,
      expiryDaysFromNow: 60,
      receivedDaysAgo: 8,
    },
    {
      id: 'BAT-INS-C1',
      batchNumber: 'INS-26C-01',
      facilityId: 'FAC-C',
      medicineId: 'MED-INS',
      quantity: 8,
      expiryDaysFromNow: 25,
      receivedDaysAgo: 22,
    },
  ],
  consumptionProfiles: [
    // MED-X
    {
      facilityId: 'FAC-A',
      medicineId: 'MED-X',
      avgDailyConsumption7d: 1.25,
      avgDailyConsumption30d: 1.25,
      safetyStockDays: 7,
      historicalDailyUsage: [1, 1.5, 1, 1.5, 1, 1.5, 1.25, 1.25, 1, 1.5, 1.25, 1.25, 1, 1.5],
    },
    {
      facilityId: 'FAC-B',
      medicineId: 'MED-X',
      avgDailyConsumption7d: 2.0,
      avgDailyConsumption30d: 2.0,
      safetyStockDays: 10,
      historicalDailyUsage: [2, 2, 1.5, 2.5, 2, 2, 2, 1.5, 2.5, 2, 2, 2, 1.5, 2.5],
    },
    {
      facilityId: 'FAC-C',
      medicineId: 'MED-X',
      avgDailyConsumption7d: 1.0,
      avgDailyConsumption30d: 1.0,
      safetyStockDays: 7,
      historicalDailyUsage: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    },

    // MED-Y
    {
      facilityId: 'FAC-A',
      medicineId: 'MED-Y',
      avgDailyConsumption7d: 1.5,
      avgDailyConsumption30d: 1.5,
      safetyStockDays: 10,
      historicalDailyUsage: [1.5, 1.5, 1, 2, 1.5, 1.5, 1.5, 1, 2, 1.5, 1.5, 1.5, 1.5, 1.5],
    },
    {
      facilityId: 'FAC-B',
      medicineId: 'MED-Y',
      avgDailyConsumption7d: 2.0,
      avgDailyConsumption30d: 2.0,
      safetyStockDays: 7,
      historicalDailyUsage: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    },
    {
      facilityId: 'FAC-C',
      medicineId: 'MED-Y',
      avgDailyConsumption7d: 1.5,
      avgDailyConsumption30d: 1.5,
      safetyStockDays: 7,
      historicalDailyUsage: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
    },

    // MED-Z
    {
      facilityId: 'FAC-A',
      medicineId: 'MED-Z',
      avgDailyConsumption7d: 1.5,
      avgDailyConsumption30d: 1.5,
      safetyStockDays: 7,
      historicalDailyUsage: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
    },
    {
      facilityId: 'FAC-B',
      medicineId: 'MED-Z',
      avgDailyConsumption7d: 2.5,
      avgDailyConsumption30d: 2.5,
      safetyStockDays: 7,
      historicalDailyUsage: [2.5, 2.5, 2, 3, 2.5, 2.5, 2.5, 2, 3, 2.5, 2.5, 2.5, 2.5, 2.5],
    },
    {
      facilityId: 'FAC-C',
      medicineId: 'MED-Z',
      avgDailyConsumption7d: 1.8,
      avgDailyConsumption30d: 1.8,
      safetyStockDays: 10,
      historicalDailyUsage: [1.8, 1.8, 2, 1.6, 1.8, 1.8, 1.8, 2, 1.6, 1.8, 1.8, 1.8, 1.8, 1.8],
    },

    // MED-INS
    {
      facilityId: 'FAC-A',
      medicineId: 'MED-INS',
      avgDailyConsumption7d: 1.5,
      avgDailyConsumption30d: 1.5,
      safetyStockDays: 7,
      historicalDailyUsage: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
    },
    {
      facilityId: 'FAC-B',
      medicineId: 'MED-INS',
      avgDailyConsumption7d: 1.5,
      avgDailyConsumption30d: 1.5,
      safetyStockDays: 10,
      historicalDailyUsage: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
    },
    {
      facilityId: 'FAC-C',
      medicineId: 'MED-INS',
      avgDailyConsumption7d: 1.2,
      avgDailyConsumption30d: 1.2,
      safetyStockDays: 7,
      historicalDailyUsage: [1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2],
    },
  ],
  transitRoutes: [
    {
      fromFacilityId: 'FAC-A',
      toFacilityId: 'FAC-B',
      transitDays: 1,
      coldChainSupported: true,
      distanceKm: 42,
    },
    {
      fromFacilityId: 'FAC-B',
      toFacilityId: 'FAC-A',
      transitDays: 1,
      coldChainSupported: true,
      distanceKm: 42,
    },
    {
      fromFacilityId: 'FAC-B',
      toFacilityId: 'FAC-C',
      transitDays: 2,
      coldChainSupported: true,
      distanceKm: 88,
    },
    {
      fromFacilityId: 'FAC-C',
      toFacilityId: 'FAC-B',
      transitDays: 2,
      coldChainSupported: true,
      distanceKm: 88,
    },
    {
      fromFacilityId: 'FAC-A',
      toFacilityId: 'FAC-C',
      transitDays: 3,
      coldChainSupported: false,
      distanceKm: 124,
    },
    {
      fromFacilityId: 'FAC-C',
      toFacilityId: 'FAC-A',
      transitDays: 3,
      coldChainSupported: false,
      distanceKm: 124,
    },
  ],
  purchaseOrders: [
    {
      id: 'PO-2026-101',
      facilityId: 'FAC-A',
      medicineId: 'MED-X',
      quantity: 30,
      expectedArrivalDays: 9,
      status: 'confirmed',
    },
    {
      id: 'PO-2026-102',
      facilityId: 'FAC-B',
      medicineId: 'MED-Y',
      quantity: 25,
      expectedArrivalDays: 11,
      status: 'in_transit',
    },
  ],
  approvedTransferIds: [],
  modifiers: {
    demandMultiplier: 1.0,
    extraTransitDays: 0,
    donorStockShockPercent: 0,
    extraLeadTimeDays: 0,
  },
  assumptions: [
    {
      id: 'ASM-01',
      category: 'consumption',
      label: 'Facility A Medicine X Runway (4.0 Days)',
      detail:
        'Facility A daily consumption for Medicine X is calibrated to 1.25 units/day so 5 units equals a 4.0-day runway.',
    },
    {
      id: 'ASM-02',
      category: 'expiry',
      label: 'Facility B Medicine X FEFO Batch Split',
      detail:
        'Facility B holds 100 units of Medicine X split into 60 units expiring in 18 days and 40 units expiring in 90 days. At 2.0 units/day and 10d safety stock (20 units), 24 units on the 18-day batch are at expiry risk.',
    },
    {
      id: 'ASM-03',
      category: 'cold_chain',
      label: 'Insulin Glargine Cold-Chain & Buffer Constraint',
      detail:
        'Insulin Glargine requires cold-chain transit and a 5-day minimum usable buffer on arrival. Facility B holds a 25-unit batch expiring in 6 days to test shelf-life rejection.',
    },
    {
      id: 'ASM-04',
      category: 'transit',
      label: 'Inter-Facility Transit & Cold-Chain Corridors',
      detail:
        'FAC-A <-> FAC-B is 1 day (cold-chain supported), FAC-B <-> FAC-C is 2 days (cold-chain supported), and FAC-A <-> FAC-C is 3 days (non-cold-chain).',
    },
    {
      id: 'ASM-05',
      category: 'procurement',
      label: 'Baseline Supplier Lead Times & Open POs',
      detail:
        'Default lead times are 8–14 days by medicine, with two baseline open purchase orders (PO-2026-101 and PO-2026-102) in flight.',
    },
  ],
};
