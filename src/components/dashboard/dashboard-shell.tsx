'use client';

import { useRef, useState } from 'react';
import { gsap, MOTION_TOKENS, prefersReducedMotion, useGSAP } from '@/lib/gsap';
import { useDashboardOverlays } from '@/hooks/use-dashboard-overlays';
import { TopCommandBar } from '@/components/dashboard/top-command-bar';
import { KpiRibbon } from '@/components/dashboard/kpi-ribbon';
import { NetworkOverview } from '@/components/dashboard/network-overview';
import { ExpiryLedger } from '@/components/dashboard/expiry-ledger';
import { RedistributionQueue } from '@/components/dashboard/redistribution-queue';
import { ProcurementGap } from '@/components/dashboard/procurement-gap';
import { AiDecisionBrief } from '@/components/dashboard/ai-decision-brief';
import { StressTestPanel } from '@/components/dashboard/stress-test-panel';
import { HandoffExportModal } from '@/components/dashboard/handoff-export-modal';
import { DatasetUploadModal } from '@/components/dashboard/dataset-upload-modal';
import { SaveScenarioModal } from '@/components/dashboard/save-scenario-modal';
import { ScenarioHistoryDrawer } from '@/components/dashboard/scenario-history-drawer';
import { AuditTrailDrawer } from '@/components/dashboard/audit-trail-drawer';

type DashboardTab = 'overview' | 'expiry' | 'redistribution' | 'procurement';

const TABS: Array<{ id: DashboardTab; label: string }> = [
  { id: 'overview', label: 'Network Overview' },
  { id: 'expiry', label: 'FEFO Expiry Ledger' },
  { id: 'redistribution', label: 'Redistribution Queue' },
  { id: 'procurement', label: 'Procurement & Gap' },
];

export function DashboardShell(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const {
    activeOverlay,
    showStressPanel,
    exportTimestamp,
    toggleStressPanel,
    openOverlay,
    closeOverlay,
  } = useDashboardOverlays();
  const viewRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion() || !viewRef.current) {
        return;
      }
      gsap.fromTo(
        viewRef.current,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: MOTION_TOKENS.fast,
          ease: MOTION_TOKENS.easeOut,
          clearProps: 'transform,opacity',
        }
      );
    },
    { dependencies: [activeTab], scope: viewRef }
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
      <TopCommandBar
        showStressPanel={showStressPanel}
        onToggleStressPanel={toggleStressPanel}
        onOpenExportModal={() => openOverlay('export')}
        onOpenDatasetModal={() => openOverlay('dataset')}
        onOpenSaveModal={() => openOverlay('save')}
        onOpenHistoryDrawer={() => openOverlay('history')}
        onOpenAuditDrawer={() => openOverlay('audit')}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {showStressPanel ? <StressTestPanel /> : null}

        <KpiRibbon />

        <nav
          aria-label="Operational views"
          className="no-print flex flex-wrap gap-1 border-b border-border pb-2"
        >
          {TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-surface-elevated text-signal'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div ref={viewRef}>
          {activeTab === 'overview' ? <NetworkOverview /> : null}
          {activeTab === 'expiry' ? <ExpiryLedger /> : null}
          {activeTab === 'redistribution' ? <RedistributionQueue /> : null}
          {activeTab === 'procurement' ? <ProcurementGap /> : null}
        </div>

        <AiDecisionBrief />
      </main>

      <HandoffExportModal
        open={activeOverlay === 'export'}
        generatedAt={exportTimestamp}
        onClose={closeOverlay}
      />

      <DatasetUploadModal
        open={activeOverlay === 'dataset'}
        onClose={closeOverlay}
      />

      {activeOverlay === 'save' ? (
        <SaveScenarioModal open onClose={closeOverlay} />
      ) : null}

      <ScenarioHistoryDrawer
        open={activeOverlay === 'history'}
        onClose={closeOverlay}
      />

      <AuditTrailDrawer
        open={activeOverlay === 'audit'}
        onClose={closeOverlay}
      />
    </div>
  );
}
