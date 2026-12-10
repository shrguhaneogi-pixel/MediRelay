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

type ProcurementSortKey = 'orderQty' | 'urgency' | 'target' | 'facility';
type SortDir = 'asc' | 'desc';

const URGENCY_RANK: Record<'critical' | 'warning' | 'healthy', number> = {
  critical: 3,
  warning: 2,
  healthy: 1,
};

export function ProcurementGap(): React.ReactElement {
  const { pipelineResult } = useSimulation();
  const { selectedFacilityId } = useFacilityFilter();
  const [sortKey, setSortKey] = useState<ProcurementSortKey>('orderQty');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const containerRef = useRef<HTMLDivElement>(null);

  useScrollReveal(containerRef);

  const scopedRecommendations = useMemo(
    () =>
      selectedFacilityId === 'all'
        ? pipelineResult.procurementRecommendations
        : pipelineResult.procurementRecommendations.filter(
            (r) => r.facilityId === selectedFacilityId
          ),
    [pipelineResult.procurementRecommendations, selectedFacilityId]
  );

  const sortedRecommendations = useMemo(() => {
    return scopedRecommendations.slice().sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'orderQty':
          cmp = a.recommendedOrderQty - b.recommendedOrderQty;
          break;
        case 'urgency':
          cmp = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
          break;
        case 'target':
          cmp = a.targetStockForLeadTime - b.targetStockForLeadTime;
          break;
        case 'facility':
          cmp = a.facilityId.localeCompare(b.facilityId);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [scopedRecommendations, sortDir, sortKey]);

  const chartData = useMemo(() => {
    return scopedRecommendations
      .filter((r) => r.targetStockForLeadTime > 0 || r.recommendedOrderQty > 0)
      .slice()
      .sort((a, b) => b.recommendedOrderQty - a.recommendedOrderQty)
      .slice(0, 8)
      .map((r) => ({
        pair: `${r.facilityId}:${r.medicineId}`,
        coveredStock:
          r.usableCurrentStock +
          r.confirmedIncomingTransfers +
          r.existingPurchaseOrders,
        orderGap: r.recommendedOrderQty,
      }));
  }, [scopedRecommendations]);

  function toggleSort(nextKey: ProcurementSortKey): void {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(nextKey);
      setSortDir(nextKey === 'facility' ? 'asc' : 'desc');
    }
  }

  return (
    <div ref={containerRef} className="space-y-6">
      <ClinicalChartFrame
        title="Residual Procurement Gap vs. Covered Supply"
        subtitle="On-hand usable stock + approved incoming transfers + open POs vs. remaining supplier order gap."
        heightClassName="h-56"
        headerRight={
          <span className="metric-value rounded border border-warning/35 bg-warning/10 px-2 py-0.5 text-[11px] font-medium text-warning">
            Total Gap: {pipelineResult.summary.totalProcurementGapUnits} u
          </span>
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
            dataKey="pair"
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
            dataKey="coveredStock"
            name="Covered (Stock + Approved + PO)"
            stackId="proc"
            fill={CLINICAL_CHART_THEME.colors.info}
          />
          <Bar
            dataKey="orderGap"
            name="Recommended Order Qty"
            stackId="proc"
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
            Procurement & Residual Gap Ledger
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Supplier order quantities after deducting{' '}
            <strong className="text-clinical">approved</strong> incoming transfers and open POs.
          </p>
        </div>

        <div className="max-h-[420px] overflow-auto rounded-[10px] border border-border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 bg-surface-elevated">
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'facility'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-3.5 py-2.5 font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('facility')}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>Facility</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Medicine</th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'target'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-3.5 py-2.5 text-right font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('target')}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>Target</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Usable</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Approved In</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Open POs</th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'orderQty'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-3.5 py-2.5 text-right font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('orderQty')}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>Order Qty</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'urgency'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="px-3.5 py-2.5 font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('urgency')}
                    className="inline-flex items-center gap-1 hover:text-foreground"
                  >
                    <span>Urgency</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sortedRecommendations.map((rec) => (
                <tr
                  key={`${rec.facilityId}-${rec.medicineId}`}
                  className="hover:bg-surface-elevated/40"
                >
                  <td className="metric-value px-3.5 py-2.5 text-xs font-medium text-foreground">
                    {rec.facilityId}
                  </td>
                  <td className="metric-value px-3.5 py-2.5 text-xs text-secondary-foreground">
                    {rec.medicineId}
                  </td>
                  <td className="metric-value px-3.5 py-2.5 text-right text-xs text-muted-foreground">
                    {rec.targetStockForLeadTime}
                  </td>
                  <td className="metric-value px-3.5 py-2.5 text-right text-xs text-foreground">
                    {rec.usableCurrentStock}
                  </td>
                  <td className="metric-value px-3.5 py-2.5 text-right text-xs font-semibold text-clinical">
                    {rec.confirmedIncomingTransfers}
                  </td>
                  <td className="metric-value px-3.5 py-2.5 text-right text-xs text-signal">
                    {rec.existingPurchaseOrders}
                  </td>
                  <td
                    className={cn(
                      'metric-value px-3.5 py-2.5 text-right text-xs font-semibold',
                      rec.recommendedOrderQty > 0
                        ? 'text-warning'
                        : 'text-muted-foreground'
                    )}
                  >
                    {rec.recommendedOrderQty}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span
                      className={cn(
                        'inline-flex rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
                        rec.urgency === 'critical'
                          ? 'border-critical/40 bg-critical/10 text-critical'
                          : rec.urgency === 'warning'
                            ? 'border-warning/40 bg-warning/10 text-warning'
                            : 'border-clinical/40 bg-clinical/10 text-clinical'
                      )}
                    >
                      {rec.urgency}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
