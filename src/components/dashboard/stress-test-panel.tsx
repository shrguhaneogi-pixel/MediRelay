'use client';

import { AlertTriangle, RotateCcw, Snowflake, Zap } from 'lucide-react';
import { useSimulation } from '@/context/simulation-context';
import { STRESS_PRESETS } from '@/lib/stress-test';

function formatDelta(val: number, suffix = '', invertGood = false): {
  text: string;
  tone: string;
} {
  if (val === 0) {
    return { text: `0${suffix}`, tone: 'text-muted-foreground' };
  }
  const sign = val > 0 ? '+' : '';
  const isGood = invertGood ? val > 0 : val < 0;
  return {
    text: `${sign}${val}${suffix}`,
    tone: isGood ? 'text-healthy' : 'text-critical',
  };
}

export function StressTestPanel(): React.ReactElement {
  const {
    state,
    stressConfig,
    isStressActive,
    stressDelta,
    setStressConfig,
    resetStressConfig,
  } = useSimulation();

  function toggleFacilityIsolation(facilityId: string): void {
    const exists = stressConfig.isolatedFacilityIds.includes(facilityId);
    const nextIds = exists
      ? stressConfig.isolatedFacilityIds.filter((id) => id !== facilityId)
      : [...stressConfig.isolatedFacilityIds, facilityId];
    setStressConfig({
      ...stressConfig,
      isolatedFacilityIds: nextIds,
    });
  }

  const stockoutsDelta = formatDelta(stressDelta.criticalStockoutsDelta);
  const expiryDelta = formatDelta(stressDelta.expiryRiskUnitsDelta, ' u');
  const proposalsDelta = formatDelta(stressDelta.transferProposalsDelta);
  const procurementDelta = formatDelta(stressDelta.residualProcurementGapDelta, ' u');
  const continuityDelta = formatDelta(stressDelta.networkContinuityDelta, '%', true);

  return (
    <section
      aria-label="What-If Stress Testing"
      className="no-print rounded-[10px] border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-[6px] border border-warning/30 bg-warning/10 text-warning">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
            Interactive What-If Stress Testing
          </h2>
          {isStressActive ? (
            <span className="metric-value inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-0.5 text-[10px] font-medium uppercase text-warning">
              <span className="h-1.5 w-1.5 rounded-full bg-warning" />
              Stress Active
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={resetStressConfig}
          disabled={!isStressActive}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Clear Shocks
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {STRESS_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            title={preset.description}
            onClick={() => setStressConfig(preset.config)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-warning/50 hover:text-warning"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-border bg-background p-3">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="stress-lead-time" className="text-muted-foreground">
              Lead Time Shock
            </label>
            <span className="metric-value font-semibold text-warning">
              +{stressConfig.leadTimeShockDays}d
            </span>
          </div>
          <input
            id="stress-lead-time"
            type="range"
            min={0}
            max={14}
            step={1}
            value={stressConfig.leadTimeShockDays}
            onChange={(e) =>
              setStressConfig({
                ...stressConfig,
                leadTimeShockDays: Number(e.target.value),
              })
            }
            className="mt-2 h-1.5 w-full cursor-pointer accent-warning"
          />
        </div>

        <div className="rounded-md border border-border bg-background p-3">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="stress-demand-shock" className="text-muted-foreground">
              Demand Shock
            </label>
            <span className="metric-value font-semibold text-warning">
              {stressConfig.demandShockPercent >= 0 ? '+' : ''}
              {stressConfig.demandShockPercent}%
            </span>
          </div>
          <input
            id="stress-demand-shock"
            type="range"
            min={-30}
            max={150}
            step={5}
            value={stressConfig.demandShockPercent}
            onChange={(e) =>
              setStressConfig({
                ...stressConfig,
                demandShockPercent: Number(e.target.value),
              })
            }
            className="mt-2 h-1.5 w-full cursor-pointer accent-warning"
          />
        </div>

        <div className="rounded-md border border-border bg-background p-3">
          <p className="text-xs text-muted-foreground">Cold-Chain Excursion</p>
          <button
            type="button"
            onClick={() =>
              setStressConfig({
                ...stressConfig,
                coldChainFailure: !stressConfig.coldChainFailure,
              })
            }
            className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition-colors ${
              stressConfig.coldChainFailure
                ? 'border-critical/50 bg-critical/10 text-critical'
                : 'border-border bg-surface-elevated text-muted-foreground hover:text-foreground'
            }`}
          >
            <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
            {stressConfig.coldChainFailure ? 'Failure Active' : 'Normal Cold-Chain'}
          </button>
        </div>

        <div className="rounded-md border border-border bg-background p-3">
          <p className="text-xs text-muted-foreground">Isolate Facilities</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {state.facilities.map((fac) => {
              const isolated = stressConfig.isolatedFacilityIds.includes(fac.id);
              return (
                <button
                  key={fac.id}
                  type="button"
                  onClick={() => toggleFacilityIsolation(fac.id)}
                  className={`rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                    isolated
                      ? 'border-critical/50 bg-critical/10 text-critical'
                      : 'border-border bg-surface-elevated text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {fac.code}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isStressActive ? (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-md border border-warning/30 bg-background px-4 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-warning">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
            Baseline vs. Stressed Delta:
          </span>
          <span>
            Stockouts:{' '}
            <strong className={`metric-value ${stockoutsDelta.tone}`}>
              {stockoutsDelta.text}
            </strong>
          </span>
          <span>
            Expiry Risk:{' '}
            <strong className={`metric-value ${expiryDelta.tone}`}>
              {expiryDelta.text}
            </strong>
          </span>
          <span>
            Proposals:{' '}
            <strong className={`metric-value ${proposalsDelta.tone}`}>
              {proposalsDelta.text}
            </strong>
          </span>
          <span>
            Procurement Gap:{' '}
            <strong className={`metric-value ${procurementDelta.tone}`}>
              {procurementDelta.text}
            </strong>
          </span>
          <span>
            Continuity:{' '}
            <strong className={`metric-value ${continuityDelta.tone}`}>
              {continuityDelta.text}
            </strong>
          </span>
        </div>
      ) : null}
    </section>
  );
}
