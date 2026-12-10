'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSimulation } from '@/context/simulation-context';
import type { RiskLevel } from '@/types/supply-chain';

function riskBadgeClass(risk: RiskLevel): string {
  switch (risk) {
    case 'critical':
      return 'border-critical/40 bg-critical/10 text-critical';
    case 'warning':
      return 'border-warning/40 bg-warning/10 text-warning';
    case 'healthy':
      return 'border-healthy/40 bg-healthy/10 text-healthy';
  }
}

export function NetworkOverview(): React.ReactElement {
  const { state, pipelineResult } = useSimulation();

  const chartData = state.facilities.map((facility) => {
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
  });

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="min-w-0 rounded-lg border border-border bg-surface p-5 lg:col-span-7">
        <div className="mb-4">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Facility × Medicine Continuity Matrix
          </h2>
          <p className="text-xs text-muted-foreground">
            Usable stock, Days of Cover (DoC), and stockout risk classification.
          </p>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-elevated text-xs uppercase tracking-wider text-muted-foreground">
                <th className="px-3.5 py-2.5 font-medium">Medicine</th>
                {state.facilities.map((f) => (
                  <th key={f.id} className="px-3.5 py-2.5 font-medium">
                    {f.code}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {state.medicines.map((med) => (
                <tr key={med.id} className="hover:bg-surface-elevated/40">
                  <td className="px-3.5 py-3">
                    <div className="font-medium text-foreground">{med.code}</div>
                    <div className="text-xs text-muted-foreground">
                      {med.name}
                    </div>
                  </td>
                  {state.facilities.map((fac) => {
                    const forecast = pipelineResult.forecasts.find(
                      (f) => f.facilityId === fac.id && f.medicineId === med.id
                    );
                    if (!forecast) {
                      return (
                        <td key={fac.id} className="px-3.5 py-3 text-xs text-muted-foreground">
                          —
                        </td>
                      );
                    }
                    return (
                      <td key={fac.id} className="px-3.5 py-3">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex w-fit items-center rounded border px-2 py-0.5 text-[11px] font-medium uppercase ${riskBadgeClass(
                              forecast.riskLevel
                            )}`}
                          >
                            {forecast.riskLevel}
                          </span>
                          <span className="metric-value text-xs text-foreground">
                            {forecast.usableStock} u ·{' '}
                            {forecast.daysOfStock !== null
                              ? `${forecast.daysOfStock}d`
                              : '∞'}
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-surface p-5 lg:col-span-5">
        <div className="mb-4">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Minimum Runway vs. Lead Time
          </h2>
          <p className="text-xs text-muted-foreground">
            Lowest Days of Cover per facility compared against max supplier lead time.
          </p>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
            >
              <CartesianGrid stroke="#1E314A" strokeDasharray="3 3" />
              <XAxis
                type="number"
                tick={{ fill: '#8292A8', fontSize: 11 }}
                unit="d"
              />
              <YAxis
                type="category"
                dataKey="facility"
                tick={{ fill: '#E5EDF7', fontSize: 12 }}
                width={64}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#162438',
                  borderColor: '#1E314A',
                  color: '#E5EDF7',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                dataKey="minDaysOfStock"
                name="Min Days of Cover"
                fill="#38BDF8"
                radius={[0, 4, 4, 0]}
              />
              <Bar
                dataKey="effectiveLeadTime"
                name="Effective Lead Time"
                fill="#F3B75F"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
