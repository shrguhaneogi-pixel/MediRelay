'use client';

import Link from 'next/link';
import { ArrowLeft, Share2 } from 'lucide-react';
import {
  SimulationProvider,
  type DatasetSnapshotInput,
  type ScenarioSnapshotInput,
} from '@/context/simulation-context';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';

interface SharedScenarioViewProps {
  scenario: ScenarioSnapshotInput;
  dataset?: DatasetSnapshotInput | null;
}

export function SharedScenarioView({
  scenario,
  dataset = null,
}: SharedScenarioViewProps): React.ReactElement {
  return (
    <SimulationProvider
      initialSnapshot={scenario}
      initialDataset={dataset}
      readOnly
    >
      <DashboardShell
        topBanner={
          <div className="no-print border-b border-signal/30 bg-surface-elevated px-4 py-2.5 text-xs text-foreground sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Share2 className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                <span className="font-semibold text-signal">Shared Snapshot</span>
                <span className="text-muted-foreground">
                  &ldquo;{scenario.title}&rdquo; · Read-only permalink (/
                  {scenario.slug})
                </span>
              </div>
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-signal/50"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                Open Live Workspace
              </Link>
            </div>
          </div>
        }
      />
    </SimulationProvider>
  );
}
