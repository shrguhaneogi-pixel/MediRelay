'use client';

import { useEffect, useState } from 'react';
import { Check, Copy, FolderOpen, History, X } from 'lucide-react';
import {
  useSimulation,
  type DatasetSnapshotInput,
  type ScenarioSnapshotInput,
} from '@/context/simulation-context';
import { useDialogEscape } from '@/hooks/use-dialog-escape';

interface ScenarioHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function ScenarioHistoryDrawer({
  open,
  onClose,
}: ScenarioHistoryDrawerProps): React.ReactElement | null {
  const { hydrateFromSnapshot } = useSimulation();
  const [scenarios, setScenarios] = useState<ScenarioSnapshotInput[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  useDialogEscape(open, onClose);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    async function fetchScenarios(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/scenarios');
        if (!res.ok) {
          throw new Error(`Failed to load scenarios (${res.status})`);
        }
        const data = (await res.json()) as {
          scenarios: ScenarioSnapshotInput[];
        };
        if (!cancelled) {
          setScenarios(data.scenarios);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to load scenarios'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void fetchScenarios();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) {
    return null;
  }

  async function handleCopyShareLink(
    scenario: ScenarioSnapshotInput
  ): Promise<void> {
    if (!scenario.isPublicShare) {
      const res = await fetch(`/api/scenarios/${scenario.slug}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublicShare: true }),
      });
      if (res.ok) {
        setScenarios((prev) =>
          prev.map((item) =>
            item.slug === scenario.slug ? { ...item, isPublicShare: true } : item
          )
        );
      }
    }
    const url = `${window.location.origin}/scenarios/${scenario.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(scenario.slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      setCopiedSlug(scenario.slug);
      setTimeout(() => setCopiedSlug(null), 2000);
    }
  }

  async function handleLoadScenario(
    scenario: ScenarioSnapshotInput
  ): Promise<void> {
    let dataset: DatasetSnapshotInput | null = null;
    if (scenario.datasetId) {
      const res = await fetch(`/api/datasets/${scenario.datasetId}`);
      if (res.ok) {
        const data = (await res.json()) as { dataset?: DatasetSnapshotInput };
        dataset = data.dataset ?? null;
      }
    }
    hydrateFromSnapshot(scenario, dataset);
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Saved Scenario History"
      className="no-print fixed inset-0 z-50 flex justify-end bg-background/70"
    >
      <div className="overlay-surface flex h-full w-full max-w-md flex-col border-l border-border-strong bg-surface">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-signal" aria-hidden="true" />
            <h2 className="font-heading text-base font-semibold text-foreground">
              Saved Scenario History
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scenario history drawer"
            className="rounded-md border border-border bg-surface-elevated p-1.5 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {loading ? (
            <p className="text-xs text-muted-foreground">
              Loading saved scenarios...
            </p>
          ) : null}

          {error ? (
            <p className="text-xs text-critical">{error}</p>
          ) : null}

          {!loading && !error && scenarios.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No saved scenarios yet. Use &ldquo;Save Scenario&rdquo; in the command bar to capture a snapshot.
            </p>
          ) : null}

          {scenarios.map((scenario) => (
            <div
              key={scenario.id}
              className="rounded-md border border-border bg-background p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-foreground">
                    {scenario.title}
                  </h3>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    /{scenario.slug} ·{' '}
                    {new Date(scenario.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="rounded border border-border bg-surface-elevated px-2 py-0.5 text-[10px] text-muted-foreground">
                  {scenario.stressedResult.summary.criticalStockoutsCount} critical
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleLoadScenario(scenario)}
                  className="inline-flex items-center gap-1.5 rounded border border-signal/40 bg-signal/10 px-2.5 py-1 text-[11px] font-medium text-signal hover:bg-signal/20"
                >
                  <FolderOpen className="h-3 w-3" aria-hidden="true" />
                  Load into Workspace
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink(scenario)}
                  className="inline-flex items-center gap-1.5 rounded border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-signal/50"
                >
                  {copiedSlug === scenario.slug ? (
                    <>
                      <Check className="h-3 w-3 text-healthy" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy Share Link
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
