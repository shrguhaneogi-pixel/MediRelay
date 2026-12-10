'use client';

import { useRef } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  LayoutGrid,
  PackagePlus,
  X,
} from 'lucide-react';
import {
  CLINICAL_DURATION,
  CLINICAL_EASE,
  Flip,
  gsap,
  prefersReducedMotion,
  useGSAP,
  withMotionPreference,
} from '@/lib/gsap-setup';
import { useSimulation } from '@/context/simulation-context';
import { useFacilityFilter } from '@/context/facility-filter-context';
import { useDialogEscape } from '@/hooks/use-dialog-escape';
import {
  DASHBOARD_SCENARIOS,
  type DashboardScenarioId,
} from '@/lib/scenarios';
import { cn } from '@/lib/utils';
import type { RiskLevel } from '@/types/supply-chain';

export type DashboardTab =
  | 'overview'
  | 'expiry'
  | 'redistribution'
  | 'procurement';

export const DASHBOARD_TABS: Array<{
  id: DashboardTab;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'overview',
    label: 'Network Overview',
    shortLabel: 'Overview',
    description: 'Continuity matrix & runway vs. lead time',
  },
  {
    id: 'expiry',
    label: 'FEFO Expiry Ledger',
    shortLabel: 'Expiry Ledger',
    description: 'Batch-level FEFO consumption & waste risk',
  },
  {
    id: 'redistribution',
    label: 'Redistribution Queue',
    shortLabel: 'Redistribution',
    description: 'Inter-facility FEFO transfer proposals',
  },
  {
    id: 'procurement',
    label: 'Procurement & Gap',
    shortLabel: 'Procurement',
    description: 'Supplier order gaps after approved transfers',
  },
];

const TAB_ICONS: Record<DashboardTab, typeof LayoutGrid> = {
  overview: LayoutGrid,
  expiry: Clock,
  redistribution: ArrowLeftRight,
  procurement: PackagePlus,
};

function getFacilityWorstRisk(
  facilityId: string,
  forecasts: Array<{ facilityId: string; riskLevel: RiskLevel }>
): RiskLevel {
  const facilityForecasts = forecasts.filter((f) => f.facilityId === facilityId);
  if (facilityForecasts.some((f) => f.riskLevel === 'critical')) {
    return 'critical';
  }
  if (facilityForecasts.some((f) => f.riskLevel === 'warning')) {
    return 'warning';
  }
  return 'healthy';
}

function riskDotClass(risk: RiskLevel): string {
  switch (risk) {
    case 'critical':
      return 'bg-critical';
    case 'warning':
      return 'bg-warning';
    case 'healthy':
      return 'bg-healthy';
  }
}

interface AppSidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AppSidebar({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: AppSidebarProps): React.ReactElement {
  const {
    readOnly,
    activeScenarioId,
    state,
    pipelineResult,
    isStressActive,
    selectScenario,
    setDemandMultiplier,
  } = useSimulation();
  const { selectedFacilityId, setSelectedFacilityId } = useFacilityFilter();
  const asideRef = useRef<HTMLElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  useDialogEscape(mobileOpen, onCloseMobile);

  function handleDesktopToggle(): void {
    if (!prefersReducedMotion() && asideRef.current) {
      const targets = [
        asideRef.current,
        ...Array.from(
          asideRef.current.querySelectorAll<HTMLElement>('[data-flip-id]')
        ),
      ];
      flipStateRef.current = Flip.getState(targets, { props: 'width' });
    }
    onToggleCollapse();
  }

  useGSAP(
    () => {
      if (!flipStateRef.current) {
        return;
      }
      const flipState = flipStateRef.current;
      flipStateRef.current = null;

      const mm = withMotionPreference(() => {
        Flip.from(flipState, {
          duration: CLINICAL_DURATION.fast,
          ease: CLINICAL_EASE,
          simple: true,
          prune: true,
          clearProps: 'transform,width',
        });
        if (!collapsed) {
          gsap.from('[data-sidebar-label]', {
            opacity: 0,
            x: -4,
            duration: CLINICAL_DURATION.fast,
            ease: CLINICAL_EASE,
            clearProps: 'transform,opacity',
          });
        }
      });

      return () => mm.revert();
    },
    { dependencies: [collapsed], scope: asideRef }
  );

  const { summary, transferProposals, forecasts } = pipelineResult;

  function getTabBadge(tabId: DashboardTab): {
    text: string;
    tone: string;
  } | null {
    switch (tabId) {
      case 'overview':
        return summary.criticalStockoutsCount > 0
          ? {
              text: `${summary.criticalStockoutsCount} crit`,
              tone: 'border-critical/40 bg-critical/10 text-critical',
            }
          : {
              text: `${forecasts.length}`,
              tone: 'border-border bg-surface-elevated text-muted-foreground',
            };
      case 'expiry':
        return {
          text: `${summary.totalExpiringUnitsAtRisk}u`,
          tone:
            summary.totalExpiringUnitsAtRisk > 0
              ? 'border-warning/40 bg-warning/10 text-warning'
              : 'border-border bg-surface-elevated text-muted-foreground',
        };
      case 'redistribution':
        return {
          text: String(transferProposals.length),
          tone:
            transferProposals.length > 0
              ? 'border-signal/40 bg-signal/10 text-signal'
              : 'border-border bg-surface-elevated text-muted-foreground',
        };
      case 'procurement':
        return {
          text: `${summary.totalProcurementGapUnits}u`,
          tone:
            summary.totalProcurementGapUnits > 0
              ? 'border-border-strong bg-surface-elevated text-foreground'
              : 'border-healthy/40 bg-healthy/10 text-healthy',
        };
    }
  }

  const sidebarContent = (isMobileDrawer: boolean): React.ReactElement => {
    const isCompact = collapsed && !isMobileDrawer;
    const demandSliderId = isMobileDrawer
      ? 'demand-multiplier-slider-mobile'
      : 'demand-multiplier-slider';

    return (
      <div className="flex h-full flex-col bg-surface text-foreground">
        {/* Brand & Collapse Header */}
        <div
          className={cn(
            'flex h-14 shrink-0 items-center border-b border-border px-3.5',
            isCompact ? 'justify-center' : 'justify-between'
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              data-flip-id="brand-mark"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-border-strong bg-surface-elevated text-clinical"
            >
              <Activity className="h-4 w-4" aria-hidden="true" />
            </div>
            {!isCompact ? (
              <div data-sidebar-label className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-heading text-sm font-semibold tracking-tight text-foreground">
                    MediRelay AI
                  </span>
                </div>
                <p className="truncate text-[11px] text-muted-foreground">
                  Continuity Intelligence
                </p>
              </div>
            ) : null}
          </div>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation sidebar"
              className="rounded-[8px] border border-border bg-surface-elevated p-1.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDesktopToggle}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={cn(
                'rounded-[8px] border border-border bg-surface-elevated p-1 text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground',
                isCompact && 'hidden'
              )}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Expand button when desktop sidebar is collapsed */}
        {isCompact ? (
          <div className="flex justify-center border-b border-border py-2">
            <button
              type="button"
              onClick={handleDesktopToggle}
              aria-label="Expand sidebar"
              aria-expanded={false}
              title="Expand sidebar"
              className="rounded-[8px] border border-border bg-surface-elevated p-1.5 text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Scrollable Rail Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {/* Operational Views */}
          <div>
            {!isCompact ? (
              <p
                data-sidebar-label
                className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Operational Views
              </p>
            ) : null}
            <nav aria-label="Operational views" className="space-y-1">
              {DASHBOARD_TABS.map((tab) => {
                const Icon = TAB_ICONS[tab.id];
                const isActive = activeTab === tab.id;
                const badge = getTabBadge(tab.id);

                return (
                  <button
                    key={tab.id}
                    data-flip-id={`nav-${tab.id}`}
                    type="button"
                    onClick={() => {
                      onSelectTab(tab.id);
                      if (isMobileDrawer) {
                        onCloseMobile();
                      }
                    }}
                    title={isCompact ? tab.label : undefined}
                    aria-label={isCompact ? tab.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'group relative flex w-full items-center gap-2.5 rounded-[8px] border px-2.5 py-2 text-left text-xs font-medium transition-colors',
                      isActive
                        ? 'border-border-strong bg-surface-elevated text-foreground'
                        : 'border-transparent text-secondary-foreground hover:bg-surface-elevated/60 hover:text-foreground',
                      isCompact && 'justify-center px-0'
                    )}
                  >
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-clinical"
                      />
                    ) : null}
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive
                          ? 'text-clinical'
                          : 'text-muted-foreground group-hover:text-foreground'
                      )}
                      aria-hidden="true"
                    />
                    {!isCompact ? (
                      <>
                        <span
                          data-sidebar-label
                          className="min-w-0 flex-1 truncate"
                        >
                          {tab.label}
                        </span>
                        {badge ? (
                          <span
                            data-sidebar-label
                            className={cn(
                              'metric-value rounded border px-1.5 py-0.5 text-[10px] font-medium',
                              badge.tone
                            )}
                          >
                            {badge.text}
                          </span>
                        ) : null}
                      </>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Scenario Presets & Demand Modifier */}
          {!readOnly && !isCompact ? (
            <div data-sidebar-label className="border-t border-border pt-4">
              <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Scenario Presets
              </p>
              <div
                role="group"
                aria-label="Scenario presets"
                className="space-y-1"
              >
                {DASHBOARD_SCENARIOS.map((scenario) => {
                  const isActive = scenario.id === activeScenarioId;
                  return (
                    <button
                      key={scenario.id}
                      type="button"
                      title={scenario.description}
                      aria-pressed={isActive}
                      onClick={() =>
                        selectScenario(scenario.id as DashboardScenarioId)
                      }
                      className={cn(
                        'flex w-full items-center justify-between rounded-[8px] border px-2.5 py-1.5 text-left text-xs font-medium transition-colors',
                        isActive
                          ? 'border-signal/40 bg-signal/10 text-signal'
                          : 'border-transparent text-secondary-foreground hover:bg-surface-elevated/60 hover:text-foreground'
                      )}
                    >
                      <span className="truncate">{scenario.shortLabel}</span>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-signal"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 rounded-[10px] border border-border bg-background/70 p-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label
                    htmlFor={demandSliderId}
                    className="font-medium text-secondary-foreground"
                  >
                    Demand Multiplier
                  </label>
                  <span className="metric-value font-semibold text-signal">
                    {state.modifiers.demandMultiplier.toFixed(1)}x
                  </span>
                </div>
                <input
                  id={demandSliderId}
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={state.modifiers.demandMultiplier}
                  onChange={(e) => setDemandMultiplier(Number(e.target.value))}
                  className="mt-2 h-1.5 w-full cursor-pointer accent-signal"
                />
              </div>
            </div>
          ) : null}

          {/* Facility Network Quick Scope */}
          <div className="border-t border-border pt-4">
            {!isCompact ? (
              <div
                data-sidebar-label
                className="mb-2 flex items-center justify-between px-2"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Facility Network
                </p>
                {selectedFacilityId !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => setSelectedFacilityId('all')}
                    className="text-[10px] font-medium text-signal hover:underline"
                  >
                    Reset
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1">
              {state.facilities.map((facility) => {
                const worstRisk = getFacilityWorstRisk(facility.id, forecasts);
                const isSelected = selectedFacilityId === facility.id;

                return (
                  <button
                    key={facility.id}
                    data-flip-id={`fac-${facility.id}`}
                    type="button"
                    onClick={() =>
                      setSelectedFacilityId(isSelected ? 'all' : facility.id)
                    }
                    title={`${facility.code} — ${facility.name}`}
                    aria-label={`${facility.code} — ${facility.name} (${worstRisk} risk)`}
                    aria-pressed={isSelected}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-[8px] border px-2.5 py-1.5 text-left transition-colors',
                      isSelected
                        ? 'border-clinical/40 bg-clinical/10 text-foreground'
                        : 'border-transparent text-secondary-foreground hover:bg-surface-elevated/60 hover:text-foreground',
                      isCompact && 'justify-center px-0'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-2 w-2 shrink-0 rounded-full',
                        riskDotClass(worstRisk)
                      )}
                    />
                    {!isCompact ? (
                      <div data-sidebar-label className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="metric-value text-[11px] font-semibold text-foreground">
                            {facility.code}
                          </span>
                          <span className="text-[10px] uppercase text-muted-foreground">
                            {worstRisk}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {facility.name}
                        </p>
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Telemetry */}
        <div className="shrink-0 border-t border-border px-3 py-2.5">
          {!isCompact ? (
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="metric-value">Ref {state.referenceDate}</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 font-medium',
                  isStressActive ? 'text-warning' : 'text-healthy'
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isStressActive ? 'bg-warning' : 'bg-healthy'
                  )}
                />
                {isStressActive ? 'Stressed' : 'Nominal'}
              </span>
            </div>
          ) : (
            <div className="flex justify-center">
              <span
                title={isStressActive ? 'Stress Active' : 'Nominal Engine'}
                className={cn(
                  'h-2 w-2 rounded-full',
                  isStressActive ? 'bg-warning' : 'bg-healthy'
                )}
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Collapsible Rail */}
      <aside
        ref={asideRef}
        aria-label="Primary navigation"
        className={cn(
          'no-print hidden border-r border-border bg-surface lg:sticky lg:top-0 lg:flex lg:h-screen lg:shrink-0 lg:flex-col',
          collapsed ? 'lg:w-[68px]' : 'lg:w-64'
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="no-print fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] border-r border-border bg-surface shadow-2xl">
            {sidebarContent(true)}
          </div>
        </div>
      ) : null}
    </>
  );
}
