'use client';

import { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Clock,
  PackagePlus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useSimulation } from '@/context/simulation-context';
import {
  CLINICAL_DURATION,
  CLINICAL_EASE,
  gsap,
  useGSAP,
  useScrollReveal,
  withMotionPreference,
} from '@/lib/gsap-setup';
import { cn } from '@/lib/utils';
import type { DecisionBrief } from '@/types/supply-chain';

type ActionCategory = {
  label:
    | 'Critical Stockout'
    | 'FEFO Expiry'
    | 'Inter-Facility Transfer'
    | 'Procurement';
  toneClass: string;
  icon: React.ReactElement;
};

function categorizeAction(actionText: string, priority: string): ActionCategory {
  const lower = actionText.toLowerCase();
  if (lower.includes('transfer') || lower.includes('dispatch')) {
    return {
      label: 'Inter-Facility Transfer',
      toneClass: 'border-signal/35 bg-signal/10 text-signal',
      icon: <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />,
    };
  }
  if (lower.includes('expiry') || lower.includes('fefo')) {
    return {
      label: 'FEFO Expiry',
      toneClass: 'border-warning/35 bg-warning/10 text-warning',
      icon: <Clock className="h-3 w-3" aria-hidden="true" />,
    };
  }
  if (lower.includes('po') || lower.includes('order') || lower.includes('procure')) {
    return {
      label: 'Procurement',
      toneClass: 'border-clinical/35 bg-clinical/10 text-clinical',
      icon: <PackagePlus className="h-3 w-3" aria-hidden="true" />,
    };
  }
  return {
    label: priority === 'immediate' ? 'Critical Stockout' : 'Procurement',
    toneClass:
      priority === 'immediate'
        ? 'border-critical/35 bg-critical/10 text-critical'
        : 'border-signal/35 bg-signal/10 text-signal',
    icon: <AlertTriangle className="h-3 w-3" aria-hidden="true" />,
  };
}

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
  const briefRef = useRef<HTMLElement>(null);

  const activeBrief = brief ?? latestBrief;
  const isStale = brief !== null && generatedRevision !== stateRevision;

  useScrollReveal(briefRef);

  useGSAP(
    () => {
      if (!activeBrief) {
        return;
      }
      const mm = withMotionPreference(() => {
        gsap.from('[data-brief-block]', {
          opacity: 0,
          y: 6,
          duration: CLINICAL_DURATION.base,
          stagger: 0.04,
          ease: CLINICAL_EASE,
          clearProps: 'transform,opacity',
        });
      });
      return () => mm.revert();
    },
    {
      dependencies: [activeBrief?.executiveSummary, activeBrief?.source],
      scope: briefRef,
    }
  );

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
    <aside
      ref={briefRef}
      data-scroll-reveal
      aria-label="AI Decision Brief"
      className="relative overflow-hidden rounded-[12px] border border-border-strong bg-surface-elevated/90 p-5 backdrop-blur-md shadow-[var(--shadow-overlay)]"
    >
      {/* Subtle 1px top-edge clinical refractive accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-clinical/70 via-signal/60 to-transparent"
      />

      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-clinical/35 bg-clinical/10 text-clinical">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
                AI Decision Brief
              </h2>
              <span className="metric-value rounded border border-border bg-surface px-2 py-0.5 text-[10px] font-medium text-secondary-foreground">
                {activeScenarioName}
              </span>
              {activeBrief ? (
                <span
                  className={cn(
                    'rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
                    activeBrief.source === 'gemini'
                      ? 'border-clinical/40 bg-clinical/10 text-clinical'
                      : 'border-border-strong bg-surface text-secondary-foreground'
                  )}
                >
                  {activeBrief.source === 'gemini'
                    ? 'Live Synthesis'
                    : 'Deterministic Fallback'}
                </span>
              ) : null}
              {isStale ? (
                <span className="inline-flex items-center gap-1 rounded border border-warning/40 bg-warning/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-warning">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Stale — State Changed
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {!readOnly ? (
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-clinical/40 bg-clinical/10 px-3 py-1.5 text-xs font-medium text-clinical transition-colors hover:bg-clinical/20 disabled:opacity-50"
          >
            <RefreshCw
              className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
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
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-critical/40 bg-critical/10 px-3.5 py-2 text-xs text-critical"
        >
          <span>{error}</span>
          {!readOnly ? (
            <button
              type="button"
              onClick={() => void handleGenerate()}
              className="rounded border border-critical/40 bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground hover:text-critical"
            >
              Retry
            </button>
          ) : null}
        </div>
      ) : null}

      {loading && !activeBrief ? (
        <div className="mt-4 space-y-3" aria-busy="true">
          <div className="h-4 w-5/6 animate-pulse rounded bg-surface-overlay" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-surface-overlay" />
          <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
            <div className="h-16 animate-pulse rounded-[8px] border border-border bg-surface/60" />
            <div className="h-16 animate-pulse rounded-[8px] border border-border bg-surface/60" />
          </div>
        </div>
      ) : null}

      {activeBrief ? (
        <div className="mt-4 space-y-5">
          {/* Executive Situation Summary */}
          <div
            data-brief-block
            className="rounded-[10px] border border-border bg-surface/80 p-4"
          >
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Executive Situation Summary
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground">
              {activeBrief.executiveSummary}
            </p>
          </div>

          {/* Root Causes */}
          {activeBrief.rootCauses.length > 0 ? (
            <div data-brief-block className="space-y-2">
              <h3 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Diagnostic Root Causes
              </h3>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {activeBrief.rootCauses.map((rc, idx) => (
                  <div
                    key={`${rc.facilityId}-${rc.medicineId}-${idx}`}
                    className="rounded-[8px] border border-border bg-surface/70 px-3.5 py-2.5 text-xs"
                  >
                    <span className="metric-value inline-flex rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-semibold text-signal">
                      {rc.facilityId} · {rc.medicineId}
                    </span>
                    <p className="mt-1.5 leading-relaxed text-secondary-foreground">
                      {rc.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Prioritized Action Directives */}
          {activeBrief.recommendedActions.length > 0 ? (
            <div data-brief-block className="space-y-2">
              <h3 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Prioritized Action Directives
              </h3>
              <ol className="space-y-2">
                {activeBrief.recommendedActions.map((item, idx) => {
                  const category = categorizeAction(item.action, item.priority);
                  return (
                    <li
                      key={idx}
                      className="rounded-[8px] border border-border bg-surface/75 px-3.5 py-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="metric-value inline-flex h-5 w-6 items-center justify-center rounded border border-border-strong bg-background text-[10px] font-semibold text-foreground">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase',
                            category.toneClass
                          )}
                        >
                          {category.icon}
                          {category.label}
                        </span>
                        <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
                          {item.priority}
                        </span>
                        <span className="font-medium text-foreground">
                          {item.action}
                        </span>
                      </div>
                      <p className="mt-1.5 pl-8 text-muted-foreground">
                        {item.tradeOff}
                      </p>
                    </li>
                  );
                })}
              </ol>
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
