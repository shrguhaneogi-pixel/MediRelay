import { insertAuditLog, listAuditLogs } from '@/db/repository';
import type { AuditAction, AuditLogRecord } from '@/db/schema';

export async function recordAuditEvent(
  actorId: string,
  action: AuditAction,
  resourceId: string,
  metadata: Record<string, unknown> = {}
): Promise<AuditLogRecord> {
  return insertAuditLog({
    actorId,
    action,
    resourceId,
    metadata,
  });
}

export async function getAuditEvents(
  limit = 50,
  offset = 0
): Promise<{ items: AuditLogRecord[]; total: number }> {
  return listAuditLogs(limit, offset);
}
