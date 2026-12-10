'use client';

import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Check,
  Snowflake,
  X,
} from 'lucide-react';
import { useSimulation } from '@/context/simulation-context';
import { useFacilityFilter } from '@/context/facility-filter-context';
import { useScrollReveal } from '@/lib/gsap-setup';
import { cn } from '@/lib/utils';

type ProposalStatusFilter = 'all' | 'proposed' | 'approved' | 'rejected';
type ProposalSortKey = 'priority' | 'quantity' | 'shelfLife' | 'saved';
type SortDir = 'asc' | 'desc';

export function RedistributionQueue(): React.ReactElement {
  const {
    readOnly,
    pipelineResult,
    rejectedTransferIds,
    approveTransfer,
    rejectTransfer,
  } = useSimulation();
  const { selectedFacilityId } = useFacilityFilter();
  const [statusFilter, setStatusFilter] = useState<ProposalStatusFilter>('all');
  const [sortKey, setSortKey] = useState<ProposalSortKey>('priority');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const queueRef = useRef<HTMLElement>(null);

  useScrollReveal(queueRef);

  const scopedProposals = useMemo(() => {
    const base =
      selectedFacilityId === 'all'
        ? pipelineResult.transferProposals
        : pipelineResult.transferProposals.filter(
            (p) =>
              p.fromFacilityId === selectedFacilityId ||
              p.toFacilityId === selectedFacilityId
          );

    const filtered = base.filter((p) => {
      const effectiveStatus = rejectedTransferIds.includes(p.id)
        ? 'rejected'
        : p.status;
      return statusFilter === 'all' || effectiveStatus === statusFilter;
    });

    return filtered.slice().sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'priority':
          cmp = a.priorityScore - b.priorityScore;
          break;
        case 'quantity':
          cmp = a.quantity - b.quantity;
          break;
        case 'shelfLife':
          cmp =
            a.remainingShelfLifeOnArrivalDays -
            b.remainingShelfLifeOnArrivalDays;
          break;
        case 'saved':
          cmp = a.expiryUnitsSaved - b.expiryUnitsSaved;
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [
    pipelineResult.transferProposals,
    rejectedTransferIds,
    selectedFacilityId,
    sortDir,
    sortKey,
    statusFilter,
  ]);

  function toggleSort(nextKey: ProposalSortKey): void {
    if (sortKey === nextKey) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(nextKey);
      setSortDir('desc');
    }
  }

  if (pipelineResult.transferProposals.length === 0) {
    return (
      <div className="rounded-[10px] border border-border bg-surface p-8 text-center">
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
    <section
      ref={queueRef}
      data-scroll-reveal
      className="rounded-[10px] border border-border bg-surface p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
            Transfer Proposals Queue
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            FEFO-prioritized inter-facility transfers. Approving a transfer immediately deducts units from procurement gaps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'proposed', 'approved', 'rejected'] as const).map(
            (status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  'rounded-[8px] border px-2.5 py-1 text-[11px] font-medium capitalize transition-colors',
                  statusFilter === status
                    ? 'border-signal/40 bg-signal/10 text-signal'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                )}
              >
                {status}
              </button>
            )
          )}
        </div>
      </div>

      <div className="max-h-[440px] overflow-auto rounded-[10px] border border-border">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-surface-elevated">
            <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
              <th
                scope="col"
                aria-sort={
                  sortKey === 'priority'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="px-3.5 py-2.5 font-medium"
              >
                <button
                  type="button"
                  onClick={() => toggleSort('priority')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>Proposal</span>
                  <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Route</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Medicine / Batch</th>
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
                  sortKey === 'shelfLife'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="px-3.5 py-2.5 text-right font-medium"
              >
                <button
                  type="button"
                  onClick={() => toggleSort('shelfLife')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>Arrival Shelf-Life</span>
                  <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </th>
              <th
                scope="col"
                aria-sort={
                  sortKey === 'saved'
                    ? sortDir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="px-3.5 py-2.5 text-right font-medium"
              >
                <button
                  type="button"
                  onClick={() => toggleSort('saved')}
                  className="inline-flex items-center gap-1 hover:text-foreground"
                >
                  <span>FEFO Saved</span>
                  <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                </button>
              </th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Status</th>
              {!readOnly ? (
                <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Actions</th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {scopedProposals.length === 0 ? (
              <tr>
                <td
                  colSpan={readOnly ? 7 : 8}
                  className="px-4 py-8 text-center text-xs text-muted-foreground"
                >
                  No transfer proposals match the current filter.
                </td>
              </tr>
            ) : (
              scopedProposals.map((proposal) => {
                const isApproved = proposal.status === 'approved';
                const isRejected = rejectedTransferIds.includes(proposal.id);

                return (
                  <tr
                    key={proposal.id}
                    className={cn(
                      'transition-colors',
                      isApproved
                        ? 'bg-clinical/5'
                        : isRejected
                          ? 'opacity-60'
                          : 'hover:bg-surface-elevated/40'
                    )}
                  >
                    <td className="px-3.5 py-3">
                      <div className="metric-value text-xs font-semibold text-signal">
                        {proposal.id}
                      </div>
                      <div className="metric-value text-[10px] text-muted-foreground">
                        Score {proposal.priorityScore} · {proposal.transitDays}d transit
                      </div>
                    </td>

                    <td className="px-3.5 py-3">
                      <span className="metric-value inline-flex items-center gap-1.5 rounded border border-border bg-surface-elevated px-2 py-0.5 text-xs font-medium text-foreground">
                        <span>{proposal.fromFacilityId}</span>
                        <ArrowRight
                          className="h-3 w-3 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>{proposal.toFacilityId}</span>
                      </span>
                    </td>

                    <td className="px-3.5 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="metric-value text-xs font-medium text-foreground">
                          {proposal.medicineId}
                        </span>
                        {proposal.requiresColdChain ? (
                          <span className="inline-flex items-center gap-1 rounded border border-signal/35 bg-signal/10 px-1.5 py-0.5 text-[10px] font-medium text-signal">
                            <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
                            Cold
                          </span>
                        ) : null}
                      </div>
                      <div className="metric-value text-[11px] text-muted-foreground">
                        {proposal.batchId}
                      </div>
                    </td>

                    <td className="metric-value px-3.5 py-3 text-right text-xs font-semibold text-foreground">
                      {proposal.quantity} u
                    </td>

                    <td className="metric-value px-3.5 py-3 text-right text-xs font-medium text-clinical">
                      {proposal.remainingShelfLifeOnArrivalDays}d
                    </td>

                    <td
                      className={cn(
                        'metric-value px-3.5 py-3 text-right text-xs font-semibold',
                        proposal.expiryUnitsSaved > 0
                          ? 'text-warning'
                          : 'text-muted-foreground'
                      )}
                    >
                      {proposal.expiryUnitsSaved > 0
                        ? `${proposal.expiryUnitsSaved} u`
                        : '0 u'}
                    </td>

                    <td className="px-3.5 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider',
                          isApproved
                            ? 'border-clinical/40 bg-clinical/10 text-clinical'
                            : isRejected
                              ? 'border-critical/40 bg-critical/10 text-critical'
                              : 'border-signal/35 bg-signal/10 text-signal'
                        )}
                      >
                        {isApproved
                          ? 'Approved'
                          : isRejected
                            ? 'Rejected'
                            : 'Proposed'}
                      </span>
                    </td>

                    {!readOnly ? (
                      <td className="px-3.5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => approveTransfer(proposal.id)}
                            disabled={isApproved}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-[8px] border px-2.5 py-1 text-xs font-medium transition-colors',
                              isApproved
                                ? 'border-clinical/40 bg-clinical/15 text-clinical'
                                : 'border-border bg-surface-elevated text-foreground hover:border-clinical/50 hover:text-clinical'
                            )}
                          >
                            <Check className="h-3 w-3" aria-hidden="true" />
                            {isApproved ? 'Approved' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectTransfer(proposal.id)}
                            disabled={isRejected}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-[8px] border px-2.5 py-1 text-xs font-medium transition-colors',
                              isRejected
                                ? 'border-critical/40 bg-critical/10 text-critical'
                                : 'border-border bg-surface-elevated text-muted-foreground hover:border-critical/50 hover:text-critical'
                            )}
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                            {isRejected ? 'Rejected' : 'Reject'}
                          </button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
