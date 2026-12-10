'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Building2,
  ChevronDown,
  ChevronRight,
  FileDown,
  FileUp,
  History,
  Menu,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { SessionAuthControl } from '@/components/dashboard/session-auth-control';
import {
  DASHBOARD_TABS,
  type DashboardTab,
} from '@/components/dashboard/app-sidebar';
import { useSimulation } from '@/context/simulation-context';
import { useFacilityFilter } from '@/context/facility-filter-context';
import { useDialogEscape } from '@/hooks/use-dialog-escape';
import { checkClinicalThresholds } from '@/lib/clinical-thresholds';
import { cn } from '@/lib/utils';

interface AppHeaderProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  onOpenMobileNav: () => void;
  onOpenCommandPalette: () => void;
  showStressPanel: boolean;
  onToggleStressPanel: () => void;
  onOpenExportModal: () => void;
  onOpenDatasetModal: () => void;
  onOpenSaveModal: () => void;
  onOpenHistoryDrawer: () => void;
  onOpenAuditDrawer: () => void;
}

export function AppHeader({
  activeTab,
  onSelectTab,
  onOpenMobileNav,
  onOpenCommandPalette,
  showStressPanel,
  onToggleStressPanel,
  onOpenExportModal,
  onOpenDatasetModal,
  onOpenSaveModal,
  onOpenHistoryDrawer,
  onOpenAuditDrawer,
}: AppHeaderProps): React.ReactElement {
  const {
    readOnly,
    activeScenarioName,
    activeScenarioDescription,
    state,
    stressConfig,
    pipelineResult,
    isStressActive,
    resetSimulation,
  } = useSimulation();
  const { selectedFacilityId, setSelectedFacilityId } = useFacilityFilter();
  const [alertsOpen, setAlertsOpen] = useState<boolean>(false);
  const alertsWrapperRef = useRef<HTMLDivElement>(null);

  useDialogEscape(alertsOpen, () => setAlertsOpen(false));

  useEffect(() => {
    if (!alertsOpen) {
      return undefined;
    }
    function handlePointerDown(event: PointerEvent): void {
      if (
        alertsWrapperRef.current &&
        !alertsWrapperRef.current.contains(event.target as Node)
      ) {
        setAlertsOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [alertsOpen]);

  const activeTabMeta =
    DASHBOARD_TABS.find((t) => t.id === activeTab) ?? DASHBOARD_TABS[0]!;

  const selectedFacility =
    selectedFacilityId !== 'all'
      ? state.facilities.find((f) => f.id === selectedFacilityId) ?? null
      : null;

  const activeAlerts = useMemo(() => {
    const thresholdAlerts = checkClinicalThresholds(pipelineResult, {
      coldChainFailure: stressConfig.coldChainFailure,
    });
    const criticalPairs = pipelineResult.forecasts.filter(
      (f) => f.riskLevel === 'critical'
    );
    return {
      thresholdAlerts,
      criticalPairs,
      totalCount:
        thresholdAlerts.length +
        (pipelineResult.summary.totalExpiringUnitsAtRisk > 0 ? 1 : 0),
    };
  }, [pipelineResult, stressConfig.coldChainFailure]);

  return (
    <header
      data-entrance="header"
      className="no-print z-30 border-b border-border bg-surface/95 backdrop-blur-sm md:sticky md:top-0"
    >
      {/* Row 1: Breadcrumbs, Command Search, Facility Selector, Alerts, Auth */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation sidebar"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-border bg-surface-elevated text-foreground hover:border-border-strong lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <nav
            aria-label="Breadcrumb"
            className="flex min-w-0 items-center gap-1.5 text-xs"
          >
            <h1 className="truncate font-heading text-sm font-semibold tracking-tight text-foreground">
              MediRelay AI
            </h1>
            <ChevronRight
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="hidden truncate text-secondary-foreground sm:inline">
              {activeScenarioName}
            </span>
            <ChevronRight
              className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground sm:inline"
              aria-hidden="true"
            />
            <span className="truncate font-medium text-clinical">
              {activeTabMeta.label}
            </span>
            {selectedFacility ? (
              <>
                <ChevronRight
                  className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground md:inline"
                  aria-hidden="true"
                />
                <span className="metric-value hidden rounded border border-clinical/30 bg-clinical/10 px-1.5 py-0.5 text-[11px] font-medium text-clinical md:inline-flex">
                  {selectedFacility.code}
                </span>
              </>
            ) : null}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Global Search / Command Palette Trigger */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Search commands, facilities, and medicines"
            className="inline-flex h-8 items-center gap-2 rounded-[8px] border border-border bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
          >
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Search network...</span>
            <kbd className="hidden rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] text-secondary-foreground sm:inline-block">
              ⌘K
            </kbd>
          </button>

          {/* Facility Selector */}
          <div className="relative flex items-center">
            <Building2
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <select
              aria-label="Facility selector"
              value={selectedFacilityId}
              onChange={(e) => setSelectedFacilityId(e.target.value)}
              className="h-8 max-w-[180px] appearance-none rounded-[8px] border border-border bg-background py-1 pr-7 pl-8 text-xs font-medium text-foreground transition-colors hover:border-border-strong sm:max-w-[220px]"
            >
              <option value="all">
                All Facilities ({state.facilities.length})
              </option>
              {state.facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.code} · {fac.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          </div>

          {/* Notification Slot */}
          <div ref={alertsWrapperRef} className="relative">
            <button
              type="button"
              onClick={() => setAlertsOpen((prev) => !prev)}
              aria-label="Clinical alerts and notifications"
              aria-expanded={alertsOpen}
              className={cn(
                'relative inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-xs font-medium transition-colors',
                activeAlerts.totalCount > 0
                  ? 'border-warning/40 bg-warning/10 text-warning hover:bg-warning/15'
                  : 'border-border bg-background text-muted-foreground hover:border-border-strong hover:text-foreground'
              )}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="metric-value text-[11px]">
                {activeAlerts.totalCount}
              </span>
            </button>

            {alertsOpen ? (
              <div
                role="region"
                aria-label="Active clinical alerts"
                className="overlay-surface absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-[12px] border border-border-strong p-3.5"
              >
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="text-xs font-semibold text-foreground">
                    Clinical Telemetry Alerts
                  </span>
                  <span className="metric-value text-[11px] text-muted-foreground">
                    {activeAlerts.criticalPairs.length} critical pairs
                  </span>
                </div>

                <div className="mt-2.5 max-h-64 space-y-2 overflow-y-auto">
                  {activeAlerts.thresholdAlerts.map((alert, idx) => (
                    <div
                      key={`${alert.type}-${idx}`}
                      className="rounded-[8px] border border-critical/40 bg-critical/10 p-2.5 text-xs"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-critical">
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{alert.type}</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-foreground">
                        {alert.message}
                      </p>
                    </div>
                  ))}

                  {pipelineResult.summary.totalExpiringUnitsAtRisk > 0 ? (
                    <div className="rounded-[8px] border border-warning/40 bg-warning/10 p-2.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-warning">
                        <span>FEFO Expiry Exposure</span>
                        <span className="metric-value">
                          {pipelineResult.summary.totalExpiringUnitsAtRisk} u
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-secondary-foreground">
                        {pipelineResult.summary.expiringUnitsSavedByProposals}{' '}
                        units salvageable via proposed FEFO transfers.
                      </p>
                    </div>
                  ) : null}

                  {activeAlerts.criticalPairs.length > 0 ? (
                    <div className="rounded-[8px] border border-border bg-surface-elevated p-2.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-critical">
                        <span>Critical Stockout Pairs</span>
                        <span className="metric-value">
                          {activeAlerts.criticalPairs.length}
                        </span>
                      </div>
                      <ul className="mt-1.5 space-y-1">
                        {activeAlerts.criticalPairs.slice(0, 3).map((pair) => (
                          <li
                            key={`${pair.facilityId}-${pair.medicineId}`}
                            className="flex items-center justify-between text-[11px] text-secondary-foreground"
                          >
                            <span className="metric-value">
                              {pair.facilityId} · {pair.medicineId}
                            </span>
                            <span className="metric-value text-critical">
                              {pair.daysOfStock !== null
                                ? `${pair.daysOfStock}d cover`
                                : '∞'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {activeAlerts.totalCount === 0 &&
                  activeAlerts.criticalPairs.length === 0 ? (
                    <p className="py-2 text-xs text-muted-foreground">
                      No sub-24h runway breaches or cold-chain excursions under
                      current simulation parameters.
                    </p>
                  ) : null}
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('redistribution');
                      setAlertsOpen(false);
                    }}
                    className="rounded-[8px] border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-clinical/50 hover:text-clinical"
                  >
                    Open Queue
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAuditDrawer();
                      setAlertsOpen(false);
                    }}
                    className="rounded-[8px] border border-border bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-secondary-foreground hover:text-foreground"
                  >
                    Inspect Audit Log
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {!readOnly ? <SessionAuthControl /> : null}
        </div>
      </div>

      {/* Row 2: Live Status Context & Canonical Workspace Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/80 bg-background/50 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 font-medium text-healthy">
            <span className="h-1.5 w-1.5 rounded-full bg-healthy" />
            Live Engine
          </span>
          {isStressActive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 font-medium text-warning">
              <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              Stress Active
            </span>
          ) : null}
          <span className="hidden truncate text-muted-foreground xl:inline">
            {activeScenarioDescription}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!readOnly ? (
            <>
              <button
                type="button"
                onClick={onToggleStressPanel}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1 text-xs font-medium transition-colors',
                  showStressPanel || isStressActive
                    ? 'border-warning/50 bg-warning/10 text-warning'
                    : 'border-border bg-surface-elevated text-foreground hover:border-warning/50 hover:text-warning'
                )}
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                Stress Test
              </button>

              <button
                type="button"
                onClick={onOpenDatasetModal}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Upload Dataset
              </button>

              <button
                type="button"
                onClick={onOpenSaveModal}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Scenario
              </button>

              <button
                type="button"
                onClick={onOpenHistoryDrawer}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                History
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={onOpenAuditDrawer}
            aria-label="Open audit trail and runtime status"
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
          >
            <ShieldCheck
              className="h-3.5 w-3.5 text-healthy"
              aria-hidden="true"
            />
            Audit
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            Export Handoff
          </button>

          {!readOnly ? (
            <button
              type="button"
              onClick={resetSimulation}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
