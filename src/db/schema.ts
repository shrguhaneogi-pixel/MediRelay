import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { FacilityInventory } from '@/lib/ingestion';
import type { StressTestConfig } from '@/lib/stress-test';
import type { DecisionBrief, PipelineResult } from '@/types/supply-chain';

export const userRoleEnum = pgEnum('user_role', [
  'ops_lead',
  'analyst',
  'viewer',
]);

export const auditActionEnum = pgEnum('audit_action', [
  'SCENARIO_SAVED',
  'DATASET_UPLOADED',
  'BRIEF_GENERATED',
  'HANDOFF_EXPORTED',
  'ALERT_TRIGGERED',
]);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  externalAuthId: text('external_auth_id').notNull().unique(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: userRoleEnum('role').notNull().default('viewer'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const datasets = pgTable(
  'datasets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    uploadedBy: text('uploaded_by').notNull(),
    facilityCount: integer('facility_count').notNull(),
    payload: jsonb('payload').$type<FacilityInventory[]>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index('datasets_created_at_idx').on(table.createdAt)]
);

export const scenarios = pgTable(
  'scenarios',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    createdBy: text('created_by').notNull(),
    datasetId: uuid('dataset_id').references(() => datasets.id, {
      onDelete: 'set null',
    }),
    stressConfig: jsonb('stress_config').$type<StressTestConfig>().notNull(),
    baselineResult: jsonb('baseline_result').$type<PipelineResult>().notNull(),
    stressedResult: jsonb('stressed_result').$type<PipelineResult>().notNull(),
    latestBrief: jsonb('latest_brief').$type<DecisionBrief | null>(),
    isPublicShare: boolean('is_public_share').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('scenarios_created_at_idx').on(table.createdAt),
    index('scenarios_dataset_id_idx').on(table.datasetId),
  ]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: text('actor_id').notNull(),
    action: auditActionEnum('action').notNull(),
    resourceId: text('resource_id').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('audit_logs_created_at_idx').on(table.createdAt),
    index('audit_logs_action_idx').on(table.action),
  ]
);

export type DatasetRecord = typeof datasets.$inferSelect;
export type NewDatasetRecord = typeof datasets.$inferInsert;
export type ScenarioRecord = typeof scenarios.$inferSelect;
export type NewScenarioRecord = typeof scenarios.$inferInsert;
export type AuditLogRecord = typeof auditLogs.$inferSelect;
export type NewAuditLogRecord = typeof auditLogs.$inferInsert;
export type AuditAction = (typeof auditActionEnum.enumValues)[number];
