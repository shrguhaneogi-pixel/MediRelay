'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Snowflake,
  X,
} from 'lucide-react';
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
import { NetworkContinuityGraph } from '@/components/dashboard/network-continuity-graph';
import { useSimulation } from '@/context/simulation-context';
import { useFacilityFilter } from '@/context/facility-filter-context';
import { prefersReducedMotion, useScrollReveal } from '@/lib/gsap-setup';
import { cn } from '@/lib/utils';
import type { RiskLevel } from '@/types/supply-chain';

type RiskFilter = 'all' | RiskLevel;
type SortDirection = 'asc' | 'desc';

function riskBadgeClass(risk: RiskLevel): string {
  switch (risk) {
    case 'critical':
      return 'border-critical/40 bg-critical/10 text-critical';
    case 'warning':
      return 'border-warning/40 bg-warning/10 text-warning';
    case 'healthy':
      return 'border-clinical/40 bg-clinical/10 text-clinical';
  }
}

export function NetworkOverview(): React.ReactElement {
  const { state, pipelineResult } = useSimulation();
  const {
    selectedFacilityId,
    setSelectedFacilityId,
    highlightedMedicineId,
    setHighlightedMedicineId,
  } = useFacilityFilter();

  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');
  const [sortKey, setSortKey] = useState<string>('medicine');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const overviewRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  useScrollReveal(overviewRef);

  useEffect(() => {
    if (!highlightedMedicineId) {
      return;
    }
    const row = rowRefs.current[highlightedMedicineId];
    if (row && typeof row.scrollIntoView === 'function') {
      row.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }
  }, [highlightedMedicineId]);

  const visibleFacilities = useMemo(
    () =>
      selectedFacilityId === 'all'
        ? state.facilities
        : state.facilities.filter((f) => f.id === selectedFacilityId),
    [selectedFacilityId, state.facilities]
  );

  const { forecasts } = pipelineResult;

  const forecastMap = useMemo(() => {
    const map = new Map<string, (typeof forecasts)[number]>();
    for (const f of forecasts) {
      map.set(`${f.facilityId}::${f.medicineId}`, f);
    }
    return map;
  }, [forecasts]);

  const filteredAndSortedMedicines = useMemo(() => {
    const matching = state.medicines.filter((med) => {
      if (riskFilter === 'all') {
        return true;
      }
      return visibleFacilities.some((fac) => {
        const forecast = forecastMap.get(`${fac.id}::${med.id}`);
        return forecast?.riskLevel === riskFilter;
      });
    });

    return matching.slice().sort((a, b) => {
      if (sortKey === 'medicine') {
        const cmp = a.code.localeCompare(b.code);
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const fa = forecastMap.get(`${sortKey}::${a.id}`);
      const fb = forecastMap.get(`${sortKey}::${b.id}`);
      const da = fa?.daysOfStock ?? Number.POSITIVE_INFINITY;
      const db = fb?.daysOfStock ?? Number.POSITIVE_INFINITY;
      if (da !== db) {
        return sortDir === 'asc' ? da - db : db - da;
      }
      return a.code.localeCompare(b.code);
    });
  }, [forecastMap, riskFilter, sortDir, sortKey, state.medicines, visibleFacilities]);

  const chartData = useMemo(
    () =>
      visibleFacilities.map((facility) => {
        const facilityForecasts = pipelineResult.forecasts.filter(
          (f) => f.facilityId === facility.id
        );
        const minDays = facilityForecasts.reduce((min, f) => {
          if (f.daysOfStock === null) {
            return min;
          }
          return Math.min(min, f.daysOfStock);
        }, Number.POSITIVE_INFINITY);

        const maxLead = facilityForecasts.reduce(
          (max, f) => Math.max(max, f.effectiveLeadTimeDays),
          0
        );

        return {
          facility: facility.code,
          minDaysOfStock: Number.isFinite(minDays) ? minDays : 0,
          effectiveLeadTime: maxLead,
        };
      }),
    [pipelineResult.forecasts, visibleFacilities]
  );

  const criticalForecasts = useMemo(
    () =>
      pipelineResult.forecasts
        .filter(
          (f) =>
            f.riskLevel === 'critical' &&
            (selectedFacilityId === 'all' || f.facilityId === selectedFacilityId)
        )
        .slice()
        .sort(
          (a, b) =>
            (a.daysOfStock ?? Number.POSITIVE_INFINITY) -
            (b.daysOfStock ?? Number.POSITIVE_INFINITY)
        ),
    [pipelineResult.forecasts, selectedFacilityId]
  );

  function toggleSort(nextKey: string): void {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(nextKey);
      setSortDir('asc');
    }
  }

  const hasActiveMatrixFilter =
    riskFilter !== 'all' ||
    selectedFacilityId !== 'all' ||
    highlightedMedicineId !== null;

  return (
    <div ref={overviewRef} className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Facility × Medicine Continuity Matrix */}
      <section className="min-w-0 rounded-[10px] border border-border bg-surface p-5 lg:col-span-7">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
              Facility × Medicine Continuity Matrix
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Sortable operational grid showing usable stock, Days of Cover (DoC), and lead-time risk.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'critical', 'warning', 'healthy'] as const).map(
              (level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setRiskFilter(level)}
                  className={cn(
                    'rounded-[8px] border px-2.5 py-1 text-[11px] font-medium capitalize transition-colors',
                    riskFilter === level
                      ? 'border-clinical/40 bg-clinical/10 text-clinical'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  )}
                >
                  {level}
                </button>
              )
            )}
            {hasActiveMatrixFilter ? (
              <button
                type="button"
                onClick={() => {
                  setRiskFilter('all');
                  setSelectedFacilityId('all');
                  setHighlightedMedicineId(null);
                }}
                className="inline-flex items-center gap-1 rounded-[8px] border border-border-strong bg-surface-elevated px-2 py-1 text-[11px] font-medium text-secondary-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                Reset Grid
              </button>
            ) : null}
          </div>
        </div>

        <div className="max-h-[420px] overflow-auto rounded-[10px] border border-border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-20 bg-surface-elevated">
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                <th
                  scope="col"
                  aria-sort={
                    sortKey === 'medicine'
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="sticky left-0 z-30 bg-surface-elevated px-3.5 py-2.5 font-medium"
                >
                  <button
                    type="button"
                    onClick={() => toggleSort('medicine')}
                    className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground"
                  >
                    <span>Medicine</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                {visibleFacilities.map((f) => (
                  <th
                    key={f.id}
                    scope="col"
                    aria-sort={
                      sortKey === f.id
                        ? sortDir === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                    }
                    className="px-3.5 py-2.5 font-medium"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(f.id)}
                      className="inline-flex items-center gap-1.5 font-mono font-medium text-muted-foreground hover:text-foreground"
                    >
                      <span>{f.code}</span>
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredAndSortedMedicines.length === 0 ? (
                <tr>
                  <td
                    colSpan={visibleFacilities.length + 1}
                    className="px-4 py-8 text-center text-xs text-muted-foreground"
                  >
                    No medicines match the selected risk filter.
                  </td>
                </tr>
              ) : (
                filteredAndSortedMedicines.map((med) => {
                  const isHighlighted = highlightedMedicineId === med.id;
                  return (
                    <tr
                      key={med.id}
                      ref={(el) => {
                        rowRefs.current[med.id] = el;
                      }}
                      className={cn(
                        'transition-colors',
                        isHighlighted
                          ? 'bg-clinical/10 ring-1 ring-inset ring-clinical/40'
                          : 'hover:bg-surface-elevated/40'
                      )}
                    >
                      <td
                        className={cn(
                          'sticky left-0 z-10 border-r border-border/60 px-3.5 py-3',
                          isHighlighted ? 'bg-surface-elevated' : 'bg-surface'
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="metric-value text-xs font-semibold text-foreground">
                            {med.code}
                          </span>
                          {med.requiresColdChain ? (
                            <span
                              title="Cold-chain required"
                              className="inline-flex items-center rounded border border-signal/30 bg-signal/10 px-1 py-0.5 text-[10px] text-signal"
                            >
                              <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
                            </span>
                          ) : null}
                        </div>
                        <div className="max-w-[180px] truncate text-[11px] text-muted-foreground">
                          {med.name}
                        </div>
                      </td>
                      {visibleFacilities.map((fac) => {
                        const forecast = forecastMap.get(`${fac.id}::${med.id}`);
                        if (!forecast) {
                          return (
                            <td
                              key={fac.id}
                              className="metric-value px-3.5 py-3 text-xs text-muted-foreground"
                            >
                              —
                            </td>
                          );
                        }
                        return (
                          <td key={fac.id} className="px-3.5 py-3 align-top">
                            <div className="flex flex-col gap-1">
                              <span
                                className={cn(
                                  'inline-flex w-fit items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
                                  riskBadgeClass(forecast.riskLevel)
                                )}
                              >
                                {forecast.riskLevel}
                              </span>
                              <span className="metric-value text-xs font-medium text-foreground">
                                {forecast.usableStock} u ·{' '}
                                {forecast.daysOfStock !== null
                                  ? `${forecast.daysOfStock}d`
                                  : '∞'}
                              </span>
                              <span className="metric-value text-[10px] text-muted-foreground">
                                LT {forecast.effectiveLeadTimeDays}d
                              </span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Minimum Runway vs. Lead Time + Critical Stockouts */}
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
        <ClinicalChartFrame
          title="Minimum Runway vs. Lead Time"
          subtitle="Lowest Days of Cover per facility compared against max supplier lead time."
          heightClassName="h-60"
        >
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
          >
            <CartesianGrid
              stroke={CLINICAL_CHART_THEME.gridStroke}
              strokeDasharray="3 3"
            />
            <XAxis
              type="number"
              tick={{
                fill: CLINICAL_CHART_THEME.tickFill,
                fontSize: 11,
                fontFamily: 'var(--font-ibm-plex-mono)',
              }}
              stroke={CLINICAL_CHART_THEME.axisStroke}
              unit="d"
            />
            <YAxis
              type="category"
              dataKey="facility"
              tick={{
                fill: CLINICAL_CHART_THEME.tooltipInk,
                fontSize: 11,
                fontFamily: 'var(--font-ibm-plex-mono)',
              }}
              stroke={CLINICAL_CHART_THEME.axisStroke}
              width={64}
            />
            <Tooltip contentStyle={CLINICAL_TOOLTIP_STYLE} />
            <Legend
              wrapperStyle={{
                fontSize: '11px',
                fontFamily: 'var(--font-ibm-plex-mono)',
              }}
            />
            <Bar
              dataKey="minDaysOfStock"
              name="Min Days of Cover"
              fill={CLINICAL_CHART_THEME.colors.healthy}
              radius={[0, 4, 4, 0]}
            />
            <Bar
              dataKey="effectiveLeadTime"
              name="Effective Lead Time"
              fill={CLINICAL_CHART_THEME.colors.warning}
              radius={[0, 4, 4, 0]}
            />
          </BarChart>
        </ClinicalChartFrame>

        <section
          data-scroll-reveal
          className="rounded-[10px] border border-border bg-surface p-4"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className={cn(
                  'h-4 w-4',
                  criticalForecasts.length > 0
                    ? 'text-critical'
                    : 'text-clinical'
                )}
                aria-hidden="true"
              />
              <h3 className="font-heading text-xs font-semibold uppercase tracking-wider text-foreground">
                Critical Stockout Watch
              </h3>
            </div>
            <span className="metric-value text-[11px] text-muted-foreground">
              {criticalForecasts.length} pair(s)
            </span>
          </div>

          {criticalForecasts.length === 0 ? (
            <p className="text-xs text-clinical">
              No facility-medicine pairs are currently in critical stockout state.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {criticalForecasts.slice(0, 4).map((item) => (
                <li
                  key={`${item.facilityId}-${item.medicineId}`}
                  className="flex items-center justify-between rounded-[8px] border border-critical/30 bg-critical/5 px-3 py-1.5 text-xs"
                >
                  <span className="metric-value font-medium text-foreground">
                    {item.facilityId} · {item.medicineId}
                  </span>
                  <span className="metric-value text-critical">
                    {item.usableStock} u ·{' '}
                    {item.daysOfStock !== null ? `${item.daysOfStock}d` : '0d'} / LT{' '}
                    {item.effectiveLeadTimeDays}d
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      </div>

      <div data-scroll-reveal>
        <NetworkContinuityGraph />
      </div>
    </div>
  );
}
