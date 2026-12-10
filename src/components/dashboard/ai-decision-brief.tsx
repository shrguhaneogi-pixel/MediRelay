'use client';

import { useState } from 'react';
import { RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import { useSimulation } from '@/context/simulation-context';
import type { DecisionBrief } from '@/types/supply-chain';

export function AiDecisionBrief(): React.ReactElement {
  const {
    readOnly,
    activeScenarioName,
    pipelineResult,
    latestBrief,
    stateRevision,
    setLatestBrief,
  } = useSimulation();
  const [brief, setBrief] = useState<DecisionBrief | null>(null);
  const [generatedRevision, setGeneratedRevision] = useState<number>(-1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBrief = brief ?? latestBrief;
  const isStale = brief !== null && generatedRevision !== stateRevision;

  async function handleGenerate(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioName: activeScenarioName,
          summary: pipelineResult.summary,
          criticalForecasts: pipelineResult.forecasts
            .filter((f) => f.riskLevel !== 'healthy')
            .slice(0, 6)
            .map((f) => ({
              facilityId: f.facilityId,
              medicineId: f.medicineId,
              usableStock: f.usableStock,
              daysOfStock: f.daysOfStock,
              effectiveLeadTimeDays: f.effectiveLeadTimeDays,
              riskLevel: f.riskLevel,
            })),
          topProposals: pipelineResult.transferProposals.slice(0, 6).map((t) => ({
            id: t.id,
            medicineId: t.medicineId,
            fromFacilityId: t.fromFacilityId,
            toFacilityId: t.toFacilityId,
            quantity: t.quantity,
            expiryUnitsSaved: t.expiryUnitsSaved,
            status: t.status,
          })),
          procurementGaps: pipelineResult.procurementRecommendations
            .filter((r) => r.recommendedOrderQty > 0)
            .slice(0, 6)
            .map((r) => ({
              facilityId: r.facilityId,
              medicineId: r.medicineId,
              recommendedOrderQty: r.recommendedOrderQty,
              confirmedIncomingTransfers: r.confirmedIncomingTransfers,
              urgency: r.urgency,
            })),
        }),
      });

      if (!response.ok) {
        throw new Error(`Brief request failed (${response.status})`);
      }

      const data = (await response.json()) as DecisionBrief;
      setBrief(data);
      setLatestBrief(data);
      setGeneratedRevision(stateRevision);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to generate decision brief'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside className="rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-signal" aria-hidden="true" />
          <h2 className="font-heading text-base font-semibold text-foreground">
            AI Decision Brief
          </h2>
          {activeBrief ? (
            <span
              className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                activeBrief.source === 'gemini'
                  ? 'border-signal/40 bg-signal/10 text-signal'
                  : 'border-border bg-surface-elevated text-muted-foreground'
              }`}
            >
              {activeBrief.source === 'gemini' ? 'Gemini AI' : 'Deterministic Fallback'}
            </span>
          ) : null}
          {isStale ? (
            <span className="inline-flex items-center gap-1 rounded border border-warning/40 bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              Stale — State Changed
            </span>
          ) : null}
        </div>

        {!readOnly ? (
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-md border border-signal/40 bg-signal/10 px-3 py-1.5 text-xs font-medium text-signal transition-colors hover:bg-signal/20 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {loading
              ? 'Synthesizing...'
              : isStale
                ? 'Refresh Brief'
                : 'Generate Decision Brief'}
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="mt-3 text-xs text-critical">{error}</p>
      ) : null}

      {loading && !activeBrief ? (
        <div className="mt-4 space-y-2">
          <div className="h-4 w-3/4 animate-pulse rounded bg-surface-elevated" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-surface-elevated" />
        </div>
      ) : null}

      {activeBrief ? (
        <div className="mt-4 space-y-4 text-sm">
          <p className="leading-relaxed text-foreground">
            {activeBrief.executiveSummary}
          </p>

          {activeBrief.recommendedActions.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Recommended Actions
              </h3>
              <ul className="space-y-2">
                {activeBrief.recommendedActions.map((item, idx) => (
                  <li
                    key={idx}
                    className="rounded-md border border-border bg-background px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] uppercase text-signal">
                        {item.priority}
                      </span>
                      <span className="font-medium text-foreground">
                        {item.action}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{item.tradeOff}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="border-t border-border pt-3 text-[11px] text-muted-foreground">
            {activeBrief.authorizationNotice}
          </p>
        </div>
      ) : !loading ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Generate a clinical decision brief grounded strictly in the current deterministic engine outputs.
        </p>
      ) : null}
    </aside>
  );
}
