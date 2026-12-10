import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '@/db/schema';

export type MediRelayDb = PostgresJsDatabase<typeof schema>;

let cachedDb: MediRelayDb | null = null;

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

export function getDb(): MediRelayDb | null {
  if (!hasDatabase()) {
    return null;
  }
  if (!cachedDb) {
    const client = postgres(process.env.DATABASE_URL!, {
      max: 5,
      prepare: false,
    });
    cachedDb = drizzle(client, { schema });
  }
  return cachedDb;
}

export const db: MediRelayDb | null = getDb();
