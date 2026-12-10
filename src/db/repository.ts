import { count, desc, eq } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { getDb, hasDatabase } from '@/db';
import {
  auditLogs,
  datasets,
  scenarios,
  type AuditAction,
  type AuditLogRecord,
  type DatasetRecord,
  type ScenarioRecord,
} from '@/db/schema';
import type { FacilityInventory } from '@/lib/ingestion';
import type { StressTestConfig } from '@/lib/stress-test';
import type { DecisionBrief, PipelineResult } from '@/types/supply-chain';

interface InMemoryStore {
  datasets: DatasetRecord[];
  scenarios: ScenarioRecord[];
  auditLogs: AuditLogRecord[];
}

const globalForStore = globalThis as typeof globalThis & {
  __medirelayMemoryStore?: InMemoryStore;
};

function getMemoryStore(): InMemoryStore {
  if (!globalForStore.__medirelayMemoryStore) {
    globalForStore.__medirelayMemoryStore = {
      datasets: [],
      scenarios: [],
      auditLogs: [],
    };
  }
  return globalForStore.__medirelayMemoryStore;
}

type DbClient = NonNullable<ReturnType<typeof getDb>>;

async function withDb<T>(
  dbAction: (db: DbClient) => Promise<T>,
  memoryFallback: () => T | Promise<T>
): Promise<T> {
  const db = getDb();
  if (hasDatabase() && db) {
    return dbAction(db);
  }
  return memoryFallback();
}

export async function listDatasets(): Promise<DatasetRecord[]> {
  return withDb(
    (db) => db.select().from(datasets).orderBy(desc(datasets.createdAt)),
    () =>
      [...getMemoryStore().datasets].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      )
  );
}

export async function getDatasetById(
  id: string
): Promise<DatasetRecord | null> {
  return withDb(
    async (db) => {
      const [row] = await db
        .select()
        .from(datasets)
        .where(eq(datasets.id, id))
        .limit(1);
      return row ?? null;
    },
    () => getMemoryStore().datasets.find((d) => d.id === id) ?? null
  );
}

export async function createDataset(input: {
  name: string;
  uploadedBy: string;
  payload: FacilityInventory[];
}): Promise<DatasetRecord> {
  return withDb(
    async (db) => {
      const [created] = await db
        .insert(datasets)
        .values({
          name: input.name,
          uploadedBy: input.uploadedBy,
          facilityCount: input.payload.length,
          payload: input.payload,
        })
        .returning();
      if (!created) {
        throw new Error('Failed to insert dataset');
      }
      return created;
    },
    () => {
      const record: DatasetRecord = {
        id: crypto.randomUUID(),
        name: input.name,
        uploadedBy: input.uploadedBy,
        facilityCount: input.payload.length,
        payload: input.payload,
        createdAt: new Date(),
      };
      getMemoryStore().datasets.unshift(record);
      return record;
    }
  );
}

export async function listScenarios(): Promise<ScenarioRecord[]> {
  return withDb(
    (db) => db.select().from(scenarios).orderBy(desc(scenarios.createdAt)),
    () =>
      [...getMemoryStore().scenarios].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      )
  );
}

export async function getScenarioBySlug(
  slug: string
): Promise<ScenarioRecord | null> {
  return withDb(
    async (db) => {
      const [row] = await db
        .select()
        .from(scenarios)
        .where(eq(scenarios.slug, slug))
        .limit(1);
      return row ?? null;
    },
    () => getMemoryStore().scenarios.find((s) => s.slug === slug) ?? null
  );
}

export async function createScenario(input: {
  title: string;
  createdBy: string;
  datasetId?: string | null;
  stressConfig: StressTestConfig;
  baselineResult: PipelineResult;
  stressedResult: PipelineResult;
  latestBrief?: DecisionBrief | null;
  isPublicShare?: boolean;
}): Promise<ScenarioRecord> {
  const slug = nanoid(10);
  return withDb(
    async (db) => {
      const [created] = await db
        .insert(scenarios)
        .values({
          slug,
          title: input.title,
          createdBy: input.createdBy,
          datasetId: input.datasetId ?? null,
          stressConfig: input.stressConfig,
          baselineResult: input.baselineResult,
          stressedResult: input.stressedResult,
          latestBrief: input.latestBrief ?? null,
          isPublicShare: input.isPublicShare ?? false,
        })
        .returning();
      if (!created) {
        throw new Error('Failed to insert scenario');
      }
      return created;
    },
    () => {
      const record: ScenarioRecord = {
        id: crypto.randomUUID(),
        slug,
        title: input.title,
        createdBy: input.createdBy,
        datasetId: input.datasetId ?? null,
        stressConfig: input.stressConfig,
        baselineResult: input.baselineResult,
        stressedResult: input.stressedResult,
        latestBrief: input.latestBrief ?? null,
        isPublicShare: input.isPublicShare ?? false,
        createdAt: new Date(),
      };
      getMemoryStore().scenarios.unshift(record);
      return record;
    }
  );
}

export async function updateScenarioShare(
  slug: string,
  isPublicShare: boolean
): Promise<ScenarioRecord | null> {
  return withDb(
    async (db) => {
      const [updated] = await db
        .update(scenarios)
        .set({ isPublicShare })
        .where(eq(scenarios.slug, slug))
        .returning();
      return updated ?? null;
    },
    () => {
      const target = getMemoryStore().scenarios.find((s) => s.slug === slug);
      if (!target) {
        return null;
      }
      target.isPublicShare = isPublicShare;
      return target;
    }
  );
}

export async function insertAuditLog(input: {
  actorId: string;
  action: AuditAction;
  resourceId: string;
  metadata: Record<string, unknown>;
}): Promise<AuditLogRecord> {
  return withDb(
    async (db) => {
      const [created] = await db
        .insert(auditLogs)
        .values({
          actorId: input.actorId,
          action: input.action,
          resourceId: input.resourceId,
          metadata: input.metadata,
        })
        .returning();
      if (!created) {
        throw new Error('Failed to insert audit log');
      }
      return created;
    },
    () => {
      const record: AuditLogRecord = {
        id: crypto.randomUUID(),
        actorId: input.actorId,
        action: input.action,
        resourceId: input.resourceId,
        metadata: input.metadata,
        createdAt: new Date(),
      };
      getMemoryStore().auditLogs.unshift(record);
      return record;
    }
  );
}

export async function listAuditLogs(
  limit = 50,
  offset = 0
): Promise<{ items: AuditLogRecord[]; total: number }> {
  const safeLimit = Math.min(200, Math.max(1, limit));
  const safeOffset = Math.max(0, offset);

  return withDb(
    async (db) => {
      const [rows, countRows] = await Promise.all([
        db
          .select()
          .from(auditLogs)
          .orderBy(desc(auditLogs.createdAt))
          .limit(safeLimit)
          .offset(safeOffset),
        db.select({ total: count() }).from(auditLogs),
      ]);
      return {
        items: rows,
        total: Number(countRows[0]?.total ?? rows.length),
      };
    },
    () => {
      const all = [...getMemoryStore().auditLogs].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      );
      return {
        items: all.slice(safeOffset, safeOffset + safeLimit),
        total: all.length,
      };
    }
  );
}
