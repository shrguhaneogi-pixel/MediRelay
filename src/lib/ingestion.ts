import { z } from 'zod';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import type {
  Batch,
  ConsumptionProfile,
  Facility,
  FacilityCode,
  SimulationState,
  TransitRoute,
} from '@/types/supply-chain';

export const FacilityInventorySchema = z.object({
  facilityId: z.string().trim().min(1, 'facilityId is required').max(64),
  name: z.string().trim().min(1, 'name is required').max(120),
  medicineId: z.string().trim().min(1).max(64).optional(),
  medicineName: z.string().trim().min(1).max(120).optional(),
  currentStock: z
    .number()
    .finite('currentStock must be a finite number')
    .min(0, 'currentStock must be >= 0'),
  dailyDemand: z
    .number()
    .finite('dailyDemand must be a finite number')
    .min(0, 'dailyDemand must be >= 0'),
  leadTimeDays: z
    .number()
    .finite('leadTimeDays must be a finite number')
    .min(0, 'leadTimeDays must be >= 0'),
  expiryDays: z
    .number()
    .finite('expiryDays must be a finite number')
    .min(0, 'expiryDays must be >= 0'),
  coldChainRequired: z.boolean(),
});

export type FacilityInventory = z.infer<typeof FacilityInventorySchema>;

export interface IngestionRowError {
  row: number;
  field: string;
  message: string;
}

export type IngestionResult =
  | { ok: true; data: FacilityInventory[] }
  | { ok: false; errors: IngestionRowError[] };

export const MAX_INGESTION_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_INGESTION_ROWS = 500;

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

const REQUIRED_HEADERS = [
  'facilityId',
  'name',
  'currentStock',
  'dailyDemand',
  'leadTimeDays',
  'expiryDays',
  'coldChainRequired',
] as const;

/**
 * RFC-4180 compliant CSV parser supporting quoted fields, escaped quotes (""),
 * embedded commas, and embedded newlines.
 */
export function parseRfc4180CsvRows(
  raw: string,
  maxRows?: number
): string[][] {
  const input = raw.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i++;
      if (maxRows !== undefined && rows.length > maxRows) {
        throw new Error(`CSV exceeds maximum allowed ${MAX_INGESTION_ROWS} data rows`);
      }
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      if (maxRows !== undefined && rows.length > maxRows) {
        throw new Error(`CSV exceeds maximum allowed ${MAX_INGESTION_ROWS} data rows`);
      }
    } else {
      currentField += ch;
    }
  }

  if (inQuotes) {
    throw new Error('Unterminated quoted field in CSV');
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  const nonEmptyRows = rows.filter(
    (row) => !(row.length === 1 && row[0]?.trim() === '')
  );
  if (maxRows !== undefined && nonEmptyRows.length > maxRows) {
    throw new Error(`CSV exceeds maximum allowed ${MAX_INGESTION_ROWS} data rows`);
  }
  return nonEmptyRows;
}

function parseStrictNumber(raw: string | undefined): number | null {
  if (raw === undefined) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed === '') {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return null;
  }
  return num;
}

function parseStrictBoolean(raw: string | undefined): boolean | null {
  if (raw === undefined) {
    return null;
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }
  return null;
}

function collectZodErrors(
  rowNumber: number,
  error: z.ZodError
): IngestionRowError[] {
  return error.issues.map((issue) => ({
    row: rowNumber,
    field: issue.path.length > 0 ? String(issue.path[0]) : 'row',
    message: issue.message,
  }));
}

export function parseFacilityCsv(raw: string): IngestionResult {
  if (getUtf8ByteLength(raw) > MAX_INGESTION_BYTES) {
    return {
      ok: false,
      errors: [
        {
          row: 0,
          field: 'csv',
          message: 'CSV payload exceeds maximum allowed size of 2 MB',
        },
      ],
    };
  }

  if (raw.trim().length === 0) {
    return {
      ok: false,
      errors: [{ row: 0, field: 'csv', message: 'CSV payload is empty' }],
    };
  }

  let rows: string[][];
  try {
    rows = parseRfc4180CsvRows(raw, MAX_INGESTION_ROWS + 1);
  } catch (err) {
    return {
      ok: false,
      errors: [
        {
          row: 0,
          field: 'csv',
          message: err instanceof Error ? err.message : 'Malformed CSV syntax',
        },
      ],
    };
  }

  if (rows.length < 2) {
    return {
      ok: false,
      errors: [
        {
          row: 0,
          field: 'csv',
          message: 'CSV must include a header row and at least one data row',
        },
      ],
    };
  }

  const headerRow = rows[0]!.map((h) => h.trim());
  const headerIndex = new Map<string, number>();
  headerRow.forEach((h, idx) => {
    if (h.length > 0 && !headerIndex.has(h)) {
      headerIndex.set(h, idx);
    }
  });

  const missingHeaders = REQUIRED_HEADERS.filter((h) => !headerIndex.has(h));
  if (missingHeaders.length > 0) {
    return {
      ok: false,
      errors: missingHeaders.map((h) => ({
        row: 0,
        field: h,
        message: `Missing required CSV column "${h}"`,
      })),
    };
  }

  const data: FacilityInventory[] = [];
  const errors: IngestionRowError[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i]!;
    const rowNum = i;

    const getCell = (col: (typeof REQUIRED_HEADERS)[number]): string | undefined => {
      const idx = headerIndex.get(col);
      return idx !== undefined ? row[idx] : undefined;
    };

    const getOptionalCell = (col: string): string | undefined => {
      const idx = headerIndex.get(col);
      return idx !== undefined ? row[idx]?.trim() : undefined;
    };

    const currentStock = parseStrictNumber(getCell('currentStock'));
    const dailyDemand = parseStrictNumber(getCell('dailyDemand'));
    const leadTimeDays = parseStrictNumber(getCell('leadTimeDays'));
    const expiryDays = parseStrictNumber(getCell('expiryDays'));
    const coldChainRequired = parseStrictBoolean(getCell('coldChainRequired'));
    const optionalMedicineId = getOptionalCell('medicineId');
    const optionalMedicineName = getOptionalCell('medicineName');

    const candidate = {
      facilityId: getCell('facilityId') ?? '',
      name: getCell('name') ?? '',
      ...(optionalMedicineId ? { medicineId: optionalMedicineId } : {}),
      ...(optionalMedicineName ? { medicineName: optionalMedicineName } : {}),
      currentStock: currentStock ?? Number.NaN,
      dailyDemand: dailyDemand ?? Number.NaN,
      leadTimeDays: leadTimeDays ?? Number.NaN,
      expiryDays: expiryDays ?? Number.NaN,
      coldChainRequired:
        coldChainRequired === null ? 'invalid' : coldChainRequired,
    };

    const parsed = FacilityInventorySchema.safeParse(candidate);
    if (!parsed.success) {
      errors.push(...collectZodErrors(rowNum, parsed.error));
    } else {
      data.push(parsed.data);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, data };
}

export function parseFacilityJson(raw: string): IngestionResult {
  if (getUtf8ByteLength(raw) > MAX_INGESTION_BYTES) {
    return {
      ok: false,
      errors: [
        {
          row: 0,
          field: 'json',
          message: 'JSON payload exceeds maximum allowed size of 2 MB',
        },
      ],
    };
  }

  if (raw.trim().length === 0) {
    return {
      ok: false,
      errors: [{ row: 0, field: 'json', message: 'JSON payload is empty' }],
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      errors: [{ row: 0, field: 'json', message: 'Invalid JSON syntax' }],
    };
  }

  if (!Array.isArray(parsedJson)) {
    return {
      ok: false,
      errors: [
        {
          row: 0,
          field: 'json',
          message: 'JSON payload must be an array of facility inventory rows',
        },
      ],
    };
  }

  if (parsedJson.length === 0) {
    return {
      ok: false,
      errors: [
        {
          row: 0,
          field: 'json',
          message: 'JSON array must contain at least one facility row',
        },
      ],
    };
  }

  if (parsedJson.length > MAX_INGESTION_ROWS) {
    return {
      ok: false,
      errors: [
        {
          row: 0,
          field: 'json',
          message: `JSON array exceeds maximum of ${MAX_INGESTION_ROWS} facility rows`,
        },
      ],
    };
  }

  const data: FacilityInventory[] = [];
  const errors: IngestionRowError[] = [];

  for (let i = 0; i < parsedJson.length; i++) {
    const item = parsedJson[i];
    const parsed = FacilityInventorySchema.safeParse(item);
    if (!parsed.success) {
      errors.push(...collectZodErrors(i + 1, parsed.error));
    } else {
      data.push(parsed.data);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, data };
}

function normalizeFacilityCode(id: string, index: number): FacilityCode {
  if (id === 'FAC-A' || id === 'FAC-B' || id === 'FAC-C') {
    return id;
  }
  const fallback: FacilityCode[] = ['FAC-A', 'FAC-B', 'FAC-C'];
  return fallback[index % fallback.length] ?? 'FAC-A';
}

/**
 * Converts validated FacilityInventory rows into an immutable SimulationState
 * without mutating CHALLENGE_BASELINE_STATE.
 */
export function buildSimulationStateFromDataset(
  datasetName: string,
  rows: FacilityInventory[]
): SimulationState {
  const coordinatesPool = [
    { x: 20, y: 28 },
    { x: 54, y: 68 },
    { x: 82, y: 32 },
    { x: 38, y: 48 },
    { x: 70, y: 60 },
  ];

  // Deduplicate facilities by facilityId while preserving order
  const facilityMap = new Map<string, Facility>();
  for (const row of rows) {
    if (!facilityMap.has(row.facilityId)) {
      const idx = facilityMap.size;
      facilityMap.set(row.facilityId, {
        id: row.facilityId,
        code: normalizeFacilityCode(row.facilityId, idx),
        name: row.name,
        region: `Ingested Sector ${idx + 1}`,
        coldChainCapable: true,
        coordinates: coordinatesPool[idx % coordinatesPool.length] ?? {
          x: 50,
          y: 50,
        },
      });
    }
  }
  const facilities: Facility[] = Array.from(facilityMap.values());

  const coreMedicines = CHALLENGE_BASELINE_STATE.medicines.map((m) => ({
    ...m,
  }));
  const primaryMed = coreMedicines[0]!;
  const hasExplicitMedicines = rows.some((r) => Boolean(r.medicineId));

  let medicines = coreMedicines;
  if (hasExplicitMedicines) {
    const medMap = new Map(coreMedicines.map((m) => [m.id, m]));
    for (const row of rows) {
      const medId = row.medicineId ?? primaryMed.id;
      const existing = medMap.get(medId);
      if (existing) {
        existing.defaultLeadTimeDays = Math.max(
          existing.defaultLeadTimeDays,
          Math.round(row.leadTimeDays)
        );
        if (row.coldChainRequired) {
          existing.requiresColdChain = true;
        }
      } else {
        medMap.set(medId, {
          id: medId,
          code: medId,
          name: row.medicineName ?? medId,
          category: 'Ingested Essential Medicine',
          unit: 'packs',
          requiresColdChain: row.coldChainRequired,
          minimumUsableBufferDays: 7,
          defaultLeadTimeDays: Math.round(row.leadTimeDays),
          unitCostUsd: 4.0,
          isChallengeCore: true,
        });
      }
    }
    medicines = Array.from(medMap.values());
  } else {
    const maxLeadTime = rows.reduce(
      (max, r) => Math.max(max, Math.round(r.leadTimeDays)),
      primaryMed.defaultLeadTimeDays
    );
    medicines = coreMedicines.map((med, idx) =>
      idx === 0
        ? {
            ...med,
            defaultLeadTimeDays: maxLeadTime,
            requiresColdChain: rows.some((r) => r.coldChainRequired),
          }
        : med
    );
  }

  const batches: Batch[] = rows.map((row, idx) => ({
    id: `BAT-ING-${idx + 1}`,
    batchNumber: `ING-${row.facilityId}-${idx + 1}`,
    facilityId: row.facilityId,
    medicineId: row.medicineId ?? primaryMed.id,
    quantity: Math.round(row.currentStock),
    expiryDaysFromNow: Math.round(row.expiryDays),
    receivedDaysAgo: 5,
  }));

  const profileMap = new Map<string, ConsumptionProfile>();
  for (const row of rows) {
    const medId = row.medicineId ?? primaryMed.id;
    const key = `${row.facilityId}::${medId}`;
    if (!profileMap.has(key)) {
      profileMap.set(key, {
        facilityId: row.facilityId,
        medicineId: medId,
        avgDailyConsumption7d: row.dailyDemand,
        avgDailyConsumption30d: row.dailyDemand,
        safetyStockDays: Math.max(3, Math.round(row.leadTimeDays / 2)),
        historicalDailyUsage: Array.from({ length: 14 }, () => row.dailyDemand),
      });
    }
  }
  const consumptionProfiles: ConsumptionProfile[] = Array.from(
    profileMap.values()
  );

  const transitRoutes: TransitRoute[] = [];
  for (let i = 0; i < facilities.length; i++) {
    for (let j = 0; j < facilities.length; j++) {
      if (i === j) continue;
      const from = facilities[i]!;
      const to = facilities[j]!;
      transitRoutes.push({
        fromFacilityId: from.id,
        toFacilityId: to.id,
        transitDays: 2,
        coldChainSupported: true,
        distanceKm: 120,
      });
    }
  }

  return {
    scenarioId: `dataset-${datasetName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    scenarioVersion: '1.0.0',
    referenceDate: CHALLENGE_BASELINE_STATE.referenceDate,
    facilities,
    medicines,
    batches,
    consumptionProfiles,
    transitRoutes,
    purchaseOrders: [],
    approvedTransferIds: [],
    modifiers: {
      demandMultiplier: 1,
      extraTransitDays: 0,
      donorStockShockPercent: 0,
      extraLeadTimeDays: 0,
    },
    assumptions: CHALLENGE_BASELINE_STATE.assumptions.map((a) => ({ ...a })),
  };
}
