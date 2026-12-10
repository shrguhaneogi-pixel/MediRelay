'use client';

import { useSimulation } from '@/context/simulation-context';

export function KpiRibbon(): React.ReactElement {
  const { pipelineResult } = useSimulation();
  const { summary, forecasts } = pipelineResult;

  const healthyCount = forecasts.filter((f) => f.riskLevel === 'healthy').length;
  const continuityScore =
    forecasts.length > 0
      ? Math.round((healthyCount / forecasts.length) * 100)
      : 100;

  const cards = [
    {
      label: 'Critical Stockouts',
      value: String(summary.criticalStockoutsCount),
      sub: `of ${forecasts.length} facility-med pairs`,
      tone:
        summary.criticalStockoutsCount > 0 ? 'text-critical' : 'text-healthy',
    },
    {
      label: 'Units at Expiry Risk',
      value: String(summary.totalExpiringUnitsAtRisk),
      sub: `${summary.expiringUnitsSavedByProposals} saved by FEFO`,
      tone:
        summary.totalExpiringUnitsAtRisk > 0 ? 'text-warning' : 'text-healthy',
    },
    {
      label: 'Transfer Proposals',
      value: String(pipelineResult.transferProposals.length),
      sub: `${summary.totalApprovedTransferUnits} / ${summary.totalProposedTransferUnits} units approved`,
      tone: 'text-signal',
    },
    {
      label: 'Residual Procurement Gap',
      value: String(summary.totalProcurementGapUnits),
      sub: 'units after approved transfers',
      tone:
        summary.totalProcurementGapUnits > 0 ? 'text-foreground' : 'text-healthy',
    },
    {
      label: 'Network Continuity',
      value: `${continuityScore}%`,
      sub: `${healthyCount} healthy pairs`,
      tone: continuityScore >= 75 ? 'text-healthy' : 'text-warning',
    },
  ];

  return (
    <section
      aria-label="Key performance telemetry"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
    >
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-lg border border-border bg-surface px-4 py-3.5"
        >
          <p className="text-xs font-medium text-muted-foreground">
            {card.label}
          </p>
          <p className={`metric-value mt-1.5 text-2xl font-semibold ${card.tone}`}>
            {card.value}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">{card.sub}</p>
        </div>
      ))}
    </section>
  );
}
