'use client';

import { useMemo, useRef } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Clock,
  PackagePlus,
} from 'lucide-react';
import {
  CLINICAL_DURATION,
  CLINICAL_EASE,
  gsap,
  useGSAP,
  withMotionPreference,
} from '@/lib/gsap-setup';
import { useSimulation } from '@/context/simulation-context';
import { useFacilityFilter } from '@/context/facility-filter-context';
import { checkClinicalThresholds } from '@/lib/clinical-thresholds';
import type { DashboardTab } from '@/components/dashboard/app-sidebar';
import { cn } from '@/lib/utils';

type KpiTone = 'critical' | 'warning' | 'info' | 'healthy';

interface KpiCardItem {
  id: string;
  label: string;
  value: string;
  numericValue: number;
  suffix: string;
  sub: string;
  statusText: string;
  tone: KpiTone;
  targetTab: DashboardTab;
  icon: React.ReactElement;
}

const TONE_STYLES: Record<
  KpiTone,
  { value: string; dot: string; badge: string; iconWrap: string }
> = {
  critical: {
    value: 'text-critical',
    dot: 'bg-critical',
    badge: 'border-critical/35 bg-critical/10 text-critical',
    iconWrap: 'border-critical/30 bg-critical/10 text-critical',
  },
  warning: {
    value: 'text-warning',
    dot: 'bg-warning',
    badge: 'border-warning/35 bg-warning/10 text-warning',
    iconWrap: 'border-warning/30 bg-warning/10 text-warning',
  },
  info: {
    value: 'text-signal',
    dot: 'bg-signal',
    badge: 'border-signal/35 bg-signal/10 text-signal',
    iconWrap: 'border-signal/30 bg-signal/10 text-signal',
  },
  healthy: {
    value: 'text-clinical',
    dot: 'bg-clinical',
    badge: 'border-clinical/35 bg-clinical/10 text-clinical',
    iconWrap: 'border-clinical/30 bg-clinical/10 text-clinical',
  },
};

interface KpiRibbonProps {
  activeTab?: DashboardTab;
  onSelectTab?: (tab: DashboardTab) => void;
}

export function KpiRibbon({
  activeTab,
  onSelectTab,
}: KpiRibbonProps): React.ReactElement {
  const { pipelineResult, stressConfig } = useSimulation();
  const { selectedFacilityId } = useFacilityFilter();
  const { summary, forecasts } = pipelineResult;
  const ribbonRef = useRef<HTMLElement>(null);
  const valueRefs = useRef<Record<string, HTMLParagraphElement | null>>({});
  const prevValuesRef = useRef<Record<string, number>>({});

  const cards = useMemo<KpiCardItem[]>(() => {
    const thresholdAlerts = checkClinicalThresholds(pipelineResult, {
      coldChainFailure: stressConfig.coldChainFailure,
    });
    const sub24hCount = thresholdAlerts.filter(
      (a) => a.type === 'SUB_24H_RUNWAY'
    ).length;

    const scopedForecasts =
      selectedFacilityId === 'all'
        ? forecasts
        : forecasts.filter((f) => f.facilityId === selectedFacilityId);

    const healthyCount = scopedForecasts.filter(
      (f) => f.riskLevel === 'healthy'
    ).length;
    const continuityScore =
      scopedForecasts.length > 0
        ? Math.round((healthyCount / scopedForecasts.length) * 100)
        : 100;

    return [
      {
        id: 'critical-stockouts',
        label: 'Critical Stockouts',
        value: String(summary.criticalStockoutsCount),
        numericValue: summary.criticalStockoutsCount,
        suffix: '',
        sub:
          sub24hCount > 0
            ? `${sub24hCount} pair(s) < 24h runway`
            : `of ${forecasts.length} facility-med pairs`,
        statusText: summary.criticalStockoutsCount > 0 ? 'Alert' : 'Clear',
        tone: summary.criticalStockoutsCount > 0 ? 'critical' : 'healthy',
        targetTab: 'overview',
        icon: <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />,
      },
      {
        id: 'expiry-risk',
        label: 'Units at Expiry Risk',
        value: String(summary.totalExpiringUnitsAtRisk),
        numericValue: summary.totalExpiringUnitsAtRisk,
        suffix: '',
        sub: `${summary.expiringUnitsSavedByProposals} saved by FEFO`,
        statusText: summary.totalExpiringUnitsAtRisk > 0 ? 'FEFO Risk' : 'Optimal',
        tone: summary.totalExpiringUnitsAtRisk > 0 ? 'warning' : 'healthy',
        targetTab: 'expiry',
        icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" />,
      },
      {
        id: 'transfer-proposals',
        label: 'Transfer Proposals',
        value: String(pipelineResult.transferProposals.length),
        numericValue: pipelineResult.transferProposals.length,
        suffix: '',
        sub: `${summary.totalApprovedTransferUnits} / ${summary.totalProposedTransferUnits} u approved`,
        statusText:
          summary.totalApprovedTransferUnits > 0 ? 'Active' : 'Queued',
        tone: 'info',
        targetTab: 'redistribution',
        icon: <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />,
      },
      {
        id: 'procurement-gap',
        label: 'Residual Procurement Gap',
        value: String(summary.totalProcurementGapUnits),
        numericValue: summary.totalProcurementGapUnits,
        suffix: '',
        sub: 'units after approved transfers',
        statusText:
          summary.totalProcurementGapUnits > 0 ? 'Order Req' : 'Covered',
        tone: summary.totalProcurementGapUnits > 0 ? 'warning' : 'healthy',
        targetTab: 'procurement',
        icon: <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />,
      },
      {
        id: 'network-continuity',
        label: 'Network Continuity',
        value: `${continuityScore}%`,
        numericValue: continuityScore,
        suffix: '%',
        sub: `${healthyCount} / ${scopedForecasts.length} healthy pairs`,
        statusText:
          continuityScore >= 75
            ? 'Resilient'
            : continuityScore >= 50
              ? 'Strained'
              : 'Degraded',
        tone:
          continuityScore >= 75
            ? 'healthy'
            : continuityScore >= 50
              ? 'warning'
              : 'critical',
        targetTab: 'overview',
        icon: <Activity className="h-3.5 w-3.5" aria-hidden="true" />,
      },
    ];
  }, [
    forecasts,
    pipelineResult,
    selectedFacilityId,
    stressConfig.coldChainFailure,
    summary,
  ]);

  useGSAP(
    () => {
      const mm = withMotionPreference(() => {
        for (const card of cards) {
          const el = valueRefs.current[card.id];
          if (!el) {
            continue;
          }
          const fromVal = prevValuesRef.current[card.id] ?? 0;
          const toVal = card.numericValue;
          if (fromVal === toVal) {
            el.textContent = card.value;
            continue;
          }
          const counter = { val: fromVal };
          gsap.to(counter, {
            val: toVal,
            duration: CLINICAL_DURATION.base,
            ease: CLINICAL_EASE,
            onUpdate: () => {
              el.textContent = `${Math.round(counter.val)}${card.suffix}`;
            },
            onComplete: () => {
              el.textContent = card.value;
            },
          });
        }
      });

      for (const card of cards) {
        prevValuesRef.current[card.id] = card.numericValue;
      }

      return () => mm.revert();
    },
    { dependencies: [cards], scope: ribbonRef }
  );

  return (
    <section
      ref={ribbonRef}
      data-entrance="kpi"
      aria-label="Key performance telemetry"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
    >
      {cards.map((card) => {
        const style = TONE_STYLES[card.tone];
        const isCurrentTab = activeTab === card.targetTab;
        const interactive = Boolean(onSelectTab);

        const content = (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border',
                    style.iconWrap
                  )}
                >
                  {card.icon}
                </span>
                <p className="truncate text-xs font-medium text-secondary-foreground">
                  {card.label}
                </p>
              </div>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
                  style.badge
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
                {card.statusText}
              </span>
            </div>

            <div className="mt-3 flex items-baseline justify-between gap-2">
              <p
                ref={(el) => {
                  valueRefs.current[card.id] = el;
                }}
                className={cn(
                  'metric-value text-2xl font-semibold tracking-tight',
                  style.value
                )}
              >
                {card.value}
              </p>
            </div>

            <p className="metric-value mt-1 truncate text-[11px] text-muted-foreground">
              {card.sub}
            </p>
          </>
        );

        if (interactive && onSelectTab) {
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onSelectTab(card.targetTab)}
              className={cn(
                'rounded-[10px] border bg-surface px-4 py-3.5 text-left transition-colors hover:border-border-strong hover:bg-surface-elevated/60',
                isCurrentTab ? 'border-border-strong' : 'border-border'
              )}
            >
              {content}
            </button>
          );
        }

        return (
          <div
            key={card.id}
            className="rounded-[10px] border border-border bg-surface px-4 py-3.5"
          >
            {content}
          </div>
        );
      })}
    </section>
  );
}
