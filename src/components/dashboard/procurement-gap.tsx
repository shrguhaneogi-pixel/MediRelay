'use client';

import { useSimulation } from '@/context/simulation-context';

export function ProcurementGap(): React.ReactElement {
  const { pipelineResult } = useSimulation();
  const recommendations = pipelineResult.procurementRecommendations;

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <div className="mb-4">
        <h2 className="font-heading text-base font-semibold text-foreground">
          Procurement & Residual Gap
        </h2>
        <p className="text-xs text-muted-foreground">
          Supplier order quantities after deducting{' '}
          <strong className="text-healthy">approved</strong> incoming transfers and open POs.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-elevated text-xs uppercase tracking-wider text-muted-foreground">
              <th className="px-3.5 py-2.5 font-medium">Facility</th>
              <th className="px-3.5 py-2.5 font-medium">Medicine</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Target</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Usable</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Approved In</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Open POs</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Order Qty</th>
              <th className="px-3.5 py-2.5 font-medium">Urgency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {recommendations.map((rec) => (
              <tr
                key={`${rec.facilityId}-${rec.medicineId}`}
                className="hover:bg-surface-elevated/40"
              >
                <td className="metric-value px-3.5 py-2.5 text-xs font-medium text-foreground">
                  {rec.facilityId}
                </td>
                <td className="metric-value px-3.5 py-2.5 text-xs text-foreground">
                  {rec.medicineId}
                </td>
                <td className="metric-value px-3.5 py-2.5 text-right text-xs text-muted-foreground">
                  {rec.targetStockForLeadTime}
                </td>
                <td className="metric-value px-3.5 py-2.5 text-right text-xs text-foreground">
                  {rec.usableCurrentStock}
                </td>
                <td className="metric-value px-3.5 py-2.5 text-right text-xs font-semibold text-healthy">
                  {rec.confirmedIncomingTransfers}
                </td>
                <td className="metric-value px-3.5 py-2.5 text-right text-xs text-signal">
                  {rec.existingPurchaseOrders}
                </td>
                <td
                  className={`metric-value px-3.5 py-2.5 text-right text-xs font-semibold ${
                    rec.recommendedOrderQty > 0
                      ? 'text-warning'
                      : 'text-muted-foreground'
                  }`}
                >
                  {rec.recommendedOrderQty}
                </td>
                <td className="px-3.5 py-2.5">
                  <span
                    className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-medium uppercase ${
                      rec.urgency === 'critical'
                        ? 'border-critical/40 bg-critical/10 text-critical'
                        : rec.urgency === 'warning'
                          ? 'border-warning/40 bg-warning/10 text-warning'
                          : 'border-healthy/40 bg-healthy/10 text-healthy'
                    }`}
                  >
                    {rec.urgency}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
