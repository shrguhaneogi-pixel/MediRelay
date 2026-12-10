'use client';

import { ArrowRight, Check, Snowflake, X } from 'lucide-react';
import { useSimulation } from '@/context/simulation-context';

export function RedistributionQueue(): React.ReactElement {
  const {
    readOnly,
    pipelineResult,
    rejectedTransferIds,
    approveTransfer,
    rejectTransfer,
  } = useSimulation();
  const proposals = pipelineResult.transferProposals;

  if (proposals.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface p-8 text-center">
        <p className="font-heading text-sm font-semibold text-foreground">
          No Inter-Facility Transfers Proposed
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Current scenario constraints do not yield eligible donor-to-recipient transfers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {proposals.map((proposal) => {
        const isApproved = proposal.status === 'approved';
        const isRejected = rejectedTransferIds.includes(proposal.id);

        return (
          <div
            key={proposal.id}
            className={`rounded-lg border bg-surface p-4 transition-colors ${
              isApproved
                ? 'border-healthy/50'
                : isRejected
                  ? 'border-border opacity-60'
                  : 'border-border'
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="metric-value text-xs font-semibold text-signal">
                    {proposal.id}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded border border-border bg-surface-elevated px-2 py-0.5 text-xs font-medium text-foreground">
                    {proposal.fromFacilityId}
                    <ArrowRight className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                    {proposal.toFacilityId}
                  </span>
                  <span className="metric-value rounded border border-border bg-surface-elevated px-2 py-0.5 text-xs font-semibold text-foreground">
                    {proposal.quantity} u · {proposal.medicineId}
                  </span>
                  {proposal.requiresColdChain ? (
                    <span className="inline-flex items-center gap-1 rounded border border-signal/30 bg-signal/10 px-2 py-0.5 text-[11px] font-medium text-signal">
                      <Snowflake className="h-3 w-3" aria-hidden="true" />
                      Cold-Chain
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    Batch:{' '}
                    <strong className="metric-value text-foreground">
                      {proposal.batchId}
                    </strong>
                  </span>
                  <span>
                    Transit:{' '}
                    <strong className="metric-value text-foreground">
                      {proposal.transitDays}d
                    </strong>
                  </span>
                  <span>
                    Shelf Life on Arrival:{' '}
                    <strong className="metric-value text-healthy">
                      {proposal.remainingShelfLifeOnArrivalDays}d
                    </strong>
                  </span>
                  {proposal.expiryUnitsSaved > 0 ? (
                    <span className="text-warning">
                      Saves{' '}
                      <strong className="metric-value">
                        {proposal.expiryUnitsSaved}
                      </strong>{' '}
                      expiring units
                    </span>
                  ) : null}
                </div>
              </div>

              {!readOnly ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => approveTransfer(proposal.id)}
                    disabled={isApproved}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isApproved
                        ? 'border-healthy/40 bg-healthy/15 text-healthy'
                        : 'border-border bg-surface-elevated text-foreground hover:border-healthy/50 hover:text-healthy'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {isApproved ? 'Approved' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectTransfer(proposal.id)}
                    disabled={isRejected}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isRejected
                        ? 'border-critical/40 bg-critical/10 text-critical'
                        : 'border-border bg-surface-elevated text-muted-foreground hover:border-critical/50 hover:text-critical'
                    }`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    {isRejected ? 'Rejected' : 'Reject'}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
