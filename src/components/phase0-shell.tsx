'use client';

import { useRef } from 'react';
import { Activity, ChevronDown, Snowflake } from 'lucide-react';
import { gsap, MOTION_TOKENS, prefersReducedMotion, useGSAP } from '@/lib/gsap';
import type { SimulationState } from '@/types/supply-chain';

interface Phase0ShellProps {
  state: SimulationState;
}

function getFacilityMedicineTotal(
  state: SimulationState,
  facilityId: string,
  medicineId: string
): number {
  return state.batches
    .filter((b) => b.facilityId === facilityId && b.medicineId === medicineId)
    .reduce((sum, b) => sum + b.quantity, 0);
}

export function Phase0Shell({ state }: Phase0ShellProps): React.ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion() || !containerRef.current) {
        return;
      }
      gsap.from(containerRef.current.querySelectorAll('[data-animate="fade"]'), {
        opacity: 0,
        y: 8,
        duration: MOTION_TOKENS.base,
        ease: MOTION_TOKENS.easeOut,
        stagger: 0.06,
        clearProps: 'transform,opacity',
      });
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface-elevated text-signal">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-heading text-lg font-semibold tracking-tight text-foreground">
                MediRelay AI
              </h1>
              <p className="text-xs text-muted-foreground">
                Medicine Continuity Intelligence
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs font-medium text-signal">
            <span className="h-1.5 w-1.5 rounded-full bg-signal" />
            <span>Phase 0 Foundation · Baseline Seeded</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <section
          data-animate="fade"
          className="rounded-lg border border-border bg-surface p-6"
        >
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-semibold text-foreground">
                Challenge Baseline Inventory
              </h2>
              <p className="text-sm text-muted-foreground">
                Summed directly from{' '}
                <code className="font-mono text-xs text-foreground">
                  CHALLENGE_BASELINE_STATE.batches
                </code>{' '}
                (Reference Date:{' '}
                <span className="metric-value">{state.referenceDate}</span>)
              </p>
            </div>
            <span className="rounded border border-border bg-surface-elevated px-2.5 py-1 font-mono text-xs text-muted-foreground">
              v{state.scenarioVersion}
            </span>
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-elevated text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Medicine</th>
                  {state.facilities.map((facility) => (
                    <th
                      key={facility.id}
                      className="px-4 py-3 text-right font-medium"
                    >
                      {facility.code}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right font-medium">Network Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.medicines.map((medicine) => {
                  const rowTotals = state.facilities.map((facility) =>
                    getFacilityMedicineTotal(state, facility.id, medicine.id)
                  );
                  const networkTotal = rowTotals.reduce((a, b) => a + b, 0);

                  return (
                    <tr
                      key={medicine.id}
                      className="transition-colors hover:bg-surface-elevated/60"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">
                            {medicine.name}
                          </span>
                          {medicine.requiresColdChain ? (
                            <span className="inline-flex items-center gap-1 rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[11px] font-medium text-signal">
                              <Snowflake className="h-3 w-3" aria-hidden="true" />
                              Cold-Chain
                            </span>
                          ) : null}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {medicine.code} · {medicine.unit}
                        </div>
                      </td>
                      {rowTotals.map((total, idx) => {
                        const facility = state.facilities[idx];
                        return (
                          <td
                            key={facility ? facility.id : idx}
                            className="metric-value px-4 py-3 text-right text-sm text-foreground"
                          >
                            {total}
                          </td>
                        );
                      })}
                      <td className="metric-value px-4 py-3 text-right text-sm font-semibold text-healthy">
                        {networkTotal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section
          data-animate="fade"
          className="rounded-lg border border-border bg-surface"
        >
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 text-sm font-medium text-foreground">
              <span>
                Documented Simulation Assumptions ({state.assumptions.length})
              </span>
              <ChevronDown
                className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="divide-y divide-border border-t border-border">
              {state.assumptions.map((assumption) => (
                <div key={assumption.id} className="px-6 py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] uppercase text-signal">
                      {assumption.category}
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {assumption.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {assumption.detail}
                  </p>
                </div>
              ))}
            </div>
          </details>
        </section>
      </main>
    </div>
  );
}
