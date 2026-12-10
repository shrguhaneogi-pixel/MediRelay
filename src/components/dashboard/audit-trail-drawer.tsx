'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useDialogEscape } from '@/hooks/use-dialog-escape';

interface AuditTrailDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface HealthRuntimeResponse {
  status: string;
  aiConfigured: boolean;
  authenticated?: boolean;
  runtime?: {
    storage: 'postgres' | 'in-memory';
    rateLimit: 'upstash' | 'local';
    alerts: 'webhook' | 'dry-run';
  };
}

interface AuditLogItem {
  id: string;
  actorId: string;
  action: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

const ACTION_TONES: Record<string, string> = {
  SCENARIO_SAVED: 'border-signal/40 bg-signal/10 text-signal',
  DATASET_UPLOADED: 'border-healthy/40 bg-healthy/10 text-healthy',
  BRIEF_GENERATED: 'border-signal/40 bg-signal/10 text-signal',
  HANDOFF_EXPORTED: 'border-border bg-surface-elevated text-foreground',
  ALERT_TRIGGERED: 'border-critical/40 bg-critical/10 text-critical',
};

export function AuditTrailDrawer({
  open,
  onClose,
}: AuditTrailDrawerProps): React.ReactElement | null {
  const [health, setHealth] = useState<HealthRuntimeResponse | null>(null);
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [auditNotice, setAuditNotice] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  useDialogEscape(open, onClose);

  useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;

    async function loadAuditAndHealth(): Promise<void> {
      setLoading(true);
      setAuditNotice(null);

      try {
        const healthRes = await fetch('/api/health');
        let isAuthenticated = true;

        if (!cancelled && healthRes.ok) {
          const healthData = (await healthRes.json()) as HealthRuntimeResponse;
          setHealth(healthData);
          if (healthData.authenticated === false) {
            isAuthenticated = false;
          }
        }

        if (!isAuthenticated) {
          if (!cancelled) {
            setItems([]);
            setTotal(0);
            setAuditNotice(
              'Production RBAC active: server audit log requires an authenticated ops_lead session.'
            );
          }
          return;
        }

        const auditRes = await fetch('/api/audit?limit=30&offset=0');

        if (!cancelled) {
          if (auditRes.ok) {
            const auditData = (await auditRes.json()) as {
              items: AuditLogItem[];
              total: number;
            };
            setItems(auditData.items);
            setTotal(auditData.total);
          } else if (auditRes.status === 401 || auditRes.status === 403) {
            setItems([]);
            setTotal(0);
            setAuditNotice(
              'Production RBAC active: server audit log requires an authenticated ops_lead session.'
            );
          } else {
            setAuditNotice(`Unable to fetch audit events (${auditRes.status}).`);
          }
        }
      } catch {
        if (!cancelled) {
          setAuditNotice('Unable to reach audit & health endpoints.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAuditAndHealth();

    return () => {
      cancelled = true;
    };
  }, [open, refreshTick]);

  if (!open) {
    return null;
  }

  const storageLabel =
    health?.runtime?.storage === 'postgres' ? 'Postgres' : 'In-Memory';
  const rateLimitLabel =
    health?.runtime?.rateLimit === 'upstash' ? 'Upstash' : 'Local';
  const alertsLabel =
    health?.runtime?.alerts === 'webhook' ? 'Webhook' : 'Dry-Run';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="System Audit Trail & Runtime Status"
      className="no-print fixed inset-0 z-50 flex justify-end bg-background/70"
    >
      <div className="overlay-surface flex h-full w-full max-w-md flex-col border-l border-border-strong bg-surface">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-clinical" aria-hidden="true" />
            <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
              Audit Trail &amp; Runtime Mode
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              aria-label="Refresh audit trail"
              className="rounded-md border border-border bg-surface-elevated p-1.5 text-muted-foreground hover:text-foreground"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close audit trail drawer"
              className="rounded-md border border-border bg-surface-elevated p-1.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="border-b border-border bg-background/60 px-5 py-3">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Live Runtime Mode
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-signal" />
              Storage: {storageLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-healthy" />
              Rate Limit: {rateLimitLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              Alerts: {alertsLabel}
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Recent Audit Events</span>
            <span className="metric-value">{total} total</span>
          </div>

          {loading ? (
            <p className="text-xs text-muted-foreground">
              Loading audit trail...
            </p>
          ) : null}

          {auditNotice ? (
            <div className="rounded-md border border-border bg-background p-3 text-xs text-muted-foreground">
              {auditNotice}
            </div>
          ) : null}

          {!loading && !auditNotice && items.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No audit events recorded in this session yet. Save a scenario,
              upload a dataset, or generate a brief to record events.
            </p>
          ) : null}

          {items.map((item) => {
            const badgeTone =
              ACTION_TONES[item.action] ??
              'border-border bg-surface-elevated text-foreground';
            return (
              <div
                key={item.id}
                className="rounded-md border border-border bg-background p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeTone}`}
                  >
                    {item.action}
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {new Date(item.createdAt).toLocaleTimeString()}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-foreground">
                  Resource: {item.resourceId}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Actor: {item.actorId}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
