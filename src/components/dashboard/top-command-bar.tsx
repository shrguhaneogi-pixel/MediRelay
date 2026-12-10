'use client';

import {
  Activity,
  FileDown,
  FileUp,
  History,
  RotateCcw,
  Save,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { SessionAuthControl } from '@/components/dashboard/session-auth-control';
import { useSimulation } from '@/context/simulation-context';
import {
  DASHBOARD_SCENARIOS,
  type DashboardScenarioId,
} from '@/lib/scenarios';

interface TopCommandBarProps {
  showStressPanel: boolean;
  onToggleStressPanel: () => void;
  onOpenExportModal: () => void;
  onOpenDatasetModal: () => void;
  onOpenSaveModal: () => void;
  onOpenHistoryDrawer: () => void;
  onOpenAuditDrawer: () => void;
}

export function TopCommandBar({
  showStressPanel,
  onToggleStressPanel,
  onOpenExportModal,
  onOpenDatasetModal,
  onOpenSaveModal,
  onOpenHistoryDrawer,
  onOpenAuditDrawer,
}: TopCommandBarProps): React.ReactElement {
  const {
    readOnly,
    activeScenarioId,
    activeScenarioDescription,
    state,
    isStressActive,
    selectScenario,
    setDemandMultiplier,
    resetSimulation,
  } = useSimulation();

  return (
    <header className="no-print border-b border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface-elevated text-signal">
            <Activity className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-heading text-lg font-semibold tracking-tight text-foreground">
                MediRelay AI
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium text-healthy">
                <span className="h-1.5 w-1.5 rounded-full bg-healthy" />
                Live Engine
              </span>
              {isStressActive ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-[11px] font-medium text-warning">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" />
                  Stress Active
                </span>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {activeScenarioDescription}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!readOnly ? (
            <>
              <div
                role="group"
                aria-label="Scenario presets"
                className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-background p-1"
              >
                {DASHBOARD_SCENARIOS.map((scenario) => {
                  const isActive = scenario.id === activeScenarioId;
                  return (
                    <button
                      key={scenario.id}
                      type="button"
                      title={scenario.description}
                      onClick={() =>
                        selectScenario(scenario.id as DashboardScenarioId)
                      }
                      className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-surface-elevated text-signal'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {scenario.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5 rounded-md border border-border bg-background px-3 py-1.5">
                <label
                  htmlFor="demand-multiplier-slider"
                  className="text-xs text-muted-foreground"
                >
                  Demand
                </label>
                <input
                  id="demand-multiplier-slider"
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={state.modifiers.demandMultiplier}
                  onChange={(e) => setDemandMultiplier(Number(e.target.value))}
                  className="h-1.5 w-20 cursor-pointer accent-signal"
                />
                <span className="metric-value w-10 text-right text-xs font-semibold text-signal">
                  {state.modifiers.demandMultiplier.toFixed(1)}x
                </span>
              </div>

              <button
                type="button"
                onClick={onToggleStressPanel}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                  showStressPanel || isStressActive
                    ? 'border-warning/50 bg-warning/10 text-warning'
                    : 'border-border bg-surface-elevated text-foreground hover:border-warning/50 hover:text-warning'
                }`}
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                Stress Test
              </button>

              <button
                type="button"
                onClick={onOpenDatasetModal}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Upload Dataset
              </button>

              <button
                type="button"
                onClick={onOpenSaveModal}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Scenario
              </button>

              <button
                type="button"
                onClick={onOpenHistoryDrawer}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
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
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />
            Audit
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-signal/50 hover:text-signal"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            Export Handoff
          </button>

          {!readOnly ? (
            <>
              <SessionAuthControl />
              <button
                type="button"
                onClick={resetSimulation}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-signal/50 hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
}
