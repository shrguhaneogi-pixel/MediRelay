'use client';

import { useSimulation } from '@/context/simulation-context';

export function ExpiryLedger(): React.ReactElement {
  const { pipelineResult } = useSimulation();
  const projections = pipelineResult.expiryProjections;

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <div className="mb-4">
        <h2 className="font-heading text-base font-semibold text-foreground">
          FEFO Expiry & Batch Ledger
        </h2>
        <p className="text-xs text-muted-foreground">
          Batch-level First-Expired, First-Out consumption simulation and excess units at risk.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-elevated text-xs uppercase tracking-wider text-muted-foreground">
              <th className="px-3.5 py-2.5 font-medium">Batch</th>
              <th className="px-3.5 py-2.5 font-medium">Facility</th>
              <th className="px-3.5 py-2.5 font-medium">Medicine</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Qty</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Expiry</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Consumed</th>
              <th className="px-3.5 py-2.5 text-right font-medium">At Risk</th>
              <th className="px-3.5 py-2.5 font-medium">Utilization</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {projections.map((batch) => {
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
                  <td className="metric-value px-3.5 py-2.5 text-xs text-muted-foreground">
                    {batch.facilityId}
                  </td>
                  <td className="metric-value px-3.5 py-2.5 text-xs text-foreground">
                    {batch.medicineId}
                  </td>
                  <td className="metric-value px-3.5 py-2.5 text-right text-xs text-foreground">
                    {batch.quantity}
                  </td>
                  <td
                    className={`metric-value px-3.5 py-2.5 text-right text-xs ${
                      batch.isExpired
                        ? 'text-critical'
                        : batch.expiryDaysFromNow <= 20
                          ? 'text-warning'
                          : 'text-foreground'
                    }`}
                  >
                    {batch.isExpired ? 'EXPIRED' : `${batch.expiryDaysFromNow}d`}
                  </td>
                  <td className="metric-value px-3.5 py-2.5 text-right text-xs text-healthy">
                    {batch.projectedConsumedBeforeExpiry}
                  </td>
                  <td
                    className={`metric-value px-3.5 py-2.5 text-right text-xs font-semibold ${
                      batch.excessUnitsAtRisk > 0
                        ? 'text-warning'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {batch.excessUnitsAtRisk}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-background">
                        <div
                          className={`h-full ${
                            batch.excessUnitsAtRisk > 0
                              ? 'bg-warning'
                              : 'bg-healthy'
                          }`}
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
    </div>
  );
}
