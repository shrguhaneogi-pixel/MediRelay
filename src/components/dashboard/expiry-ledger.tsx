'use client';

import { useMemo, useRef, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CLINICAL_CHART_THEME,
  CLINICAL_TOOLTIP_STYLE,
  ClinicalChartFrame,
} from '@/components/dashboard/clinical-chart-frame';
import { useSimulation } from '@/context/simulation-context';
import { useFacilityFilter } from '@/context/facility-filter-context';
import { useScrollReveal } from '@/lib/gsap-setup';
import { cn } from '@/lib/utils';

type ExpirySortKey = 'expiry' | 'atRisk' | 'quantity' | 'batch';
type SortDir = 'asc' | 'desc';

export function ExpiryLedger(): React.ReactElement {
  const { pipelineResult } = useSimulation();
  const { selectedFacilityId } = useFacilityFilter();
  const [sortKey, setSortKey] = useState<ExpirySortKey>('expiry');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const ledgerRef = useRef<HTMLDivElement>(null);

  useScrollReveal(ledgerRef);

  const scopedProjections = useMemo(
    () =>
      selectedFacilityId === 'all'
        ? pipelineResult.expiryProjections
        : pipelineResult.expiryProjections.filter(
            (b) => b.facilityId === selectedFacilityId
          ),
    [pipelineResult.expiryProjections, selectedFacilityId]
  );

  const sortedProjections = useMemo(() => {
    return scopedProjections.slice().sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'expiry':
          cmp = a.expiryDaysFromNow - b.expiryDaysFromNow;
          break;
        case 'atRisk':
          cmp = a.excessUnitsAtRisk - b.excessUnitsAtRisk;
          break;
        case 'quantity':
          cmp = a.quantity - b.quantity;
          break;
        case 'batch':
          cmp = a.batchNumber.localeCompare(b.batchNumber);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [scopedProjections, sortDir, sortKey]);

  const chartData = useMemo(() => {
    const priorityBatches = scopedProjections
      .slice()
      .sort((a, b) => {
        if (b.excessUnitsAtRisk !== a.excessUnitsAtRisk) {
          return b.excessUnitsAtRisk - a.excessUnitsAtRisk;
        }
        return a.expiryDaysFromNow - b.expiryDaysFromNow;
      })
      .slice(0, 8);

    return priorityBatches.map((b) => ({
      label: `${b.facilityId}:${b.batchNumber}`,
      consumed: b.projectedConsumedBeforeExpiry,
      atRisk: b.excessUnitsAtRisk,
    }));
  }, [scopedProjections]);

  const totalAtRisk = useMemo(
    () =>
      Number(
        scopedProjections
          .reduce((sum, b) => sum + b.excessUnitsAtRisk, 0)
          .toFixed(2)
      ),
    [scopedProjections]
  );

  function toggleSort(nextKey: ExpirySortKey): void {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(nextKey);
      setSortDir(nextKey === 'atRisk' ? 'desc' : 'asc');
    }
  }

  return (
    <div ref={ledgerRef} className="space-y-6">
      <ClinicalChartFrame
        title="Units at Expiry Risk & FEFO Utilization"
        subtitle="Projected FEFO consumption before expiry vs. excess units at risk across priority batches."
        heightClassName="h-56"
        headerRight={
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="metric-value rounded border border-warning/35 bg-warning/10 px-2 py-0.5 font-medium text-warning">
              {totalAtRisk} u at risk
            </span>
            <span className="metric-value rounded border border-clinical/35 bg-clinical/10 px-2 py-0.5 font-medium text-clinical">
              {pipelineResult.summary.expiringUnitsSavedByProposals} u saved by FEFO
            </span>
          </div>
        }
      >
        <BarChart
          data={chartData}
          margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
        >
          <CartesianGrid
            stroke={CLINICAL_CHART_THEME.gridStroke}
            strokeDasharray="3 3"
          />
          <XAxis
            dataKey="label"
            tick={{
              fill: CLINICAL_CHART_THEME.tickFill,
              fontSize: 10,
              fontFamily: 'var(--font-ibm-plex-mono)',
            }}
            stroke={CLINICAL_CHART_THEME.axisStroke}
          />
          <YAxis
            tick={{
              fill: CLINICAL_CHART_THEME.tickFill,
              fontSize: 11,
              fontFamily: 'var(--font-ibm-plex-mono)',
            }}
            stroke={CLINICAL_CHART_THEME.axisStroke}
          />
          <Tooltip contentStyle={CLINICAL_TOOLTIP_STYLE} />
          <Legend
            wrapperStyle={{
              fontSize: '11px',
              fontFamily: 'var(--font-ibm-plex-mono)',
            }}
          />
          <Bar
            dataKey="consumed"
            name="Projected Consumed"
            stackId="fefo"
            fill={CLINICAL_CHART_THEME.colors.healthy}
            radius={[0, 0, 0, 0]}
          />
          <Bar
            dataKey="atRisk"
            name="Excess At Risk"
            stackId="fefo"
            fill={CLINICAL_CHART_THEME.colors.warning}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ClinicalChartFrame>

      <section
        data-scroll-reveal
        className="rounded-[10px] border border-border bg-surface p-5"
      >
        <div className="mb-4">
          <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
            FEFO Expiry & Batch Ledger
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Batch-level First-Expired, First-Out consumption simulation and excess units at risk.
          </p>
        </div>

        <div className="max-h-[420px] overflow-auto rounded-[10px] border border-border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 bg-surface-elevated">
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'batch'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-3.5 py-2.5 font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('batch')}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>Batch</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Facility</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Medicine</th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'quantity'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-3.5 py-2.5 text-right font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('quantity')}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>Qty</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'expiry'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-3.5 py-2.5 text-right font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('expiry')}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>Expiry</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Consumed</th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'atRisk'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-3.5 py-2.5 text-right font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('atRisk')}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>At Risk</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Utilization</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sortedProjections.map((batch) => {
                const consumedPct =
                  batch.quantity > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (batch.projectedConsumedBeforeExpiry / batch.quantity) *
                            100
                        )
                      )
                    : 0;

                return (
                  <tr key={batch.batchId} className="hover:bg-surface-elevated/40">
                    <td className="metric-value px-3.5 py-2.5 text-xs font-medium text-foreground">
                      {batch.batchNumber}
                    </td>
                    <td className="metric-value px-3.5 py-2.5 text-xs text-secondary-foreground">
                      {batch.facilityId}
                    </td>
                    <td className="metric-value px-3.5 py-2.5 text-xs text-foreground">
                      {batch.medicineId}
                    </td>
                    <td className="metric-value px-3.5 py-2.5 text-right text-xs text-foreground">
                      {batch.quantity}
                    </td>
                    <td
                      className={cn(
                        'metric-value px-3.5 py-2.5 text-right text-xs font-medium',
                        batch.isExpired
                          ? 'text-critical'
                          : batch.expiryDaysFromNow <= 20
                            ? 'text-warning'
                            : 'text-foreground'
                      )}
                    >
                      {batch.isExpired ? 'EXPIRED' : `${batch.expiryDaysFromNow}d`}
                    </td>
                    <td className="metric-value px-3.5 py-2.5 text-right text-xs text-clinical">
                      {batch.projectedConsumedBeforeExpiry}
                    </td>
                    <td
                      className={cn(
                        'metric-value px-3.5 py-2.5 text-right text-xs font-semibold',
                        batch.excessUnitsAtRisk > 0
                          ? 'text-warning'
                          : 'text-muted-foreground'
                      )}
                    >
                      {batch.excessUnitsAtRisk}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-background">
                          <div
                            className={cn(
                              'h-full',
                              batch.excessUnitsAtRisk > 0
                                ? 'bg-warning'
                                : 'bg-clinical'
                            )}
                            style={{ width: `${consumedPct}%` }}
                          />
                        </div>
                        <span className="metric-value text-[11px] text-muted-foreground">
                          {consumedPct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
