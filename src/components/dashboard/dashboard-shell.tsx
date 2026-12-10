'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Pill, X } from 'lucide-react';
import {
  CLINICAL_DURATION,
  CLINICAL_EASE,
  gsap,
  ScrollTrigger,
  useGSAP,
  withMotionPreference,
} from '@/lib/gsap-setup';
import { useSimulation } from '@/context/simulation-context';
import { FacilityFilterProvider } from '@/context/facility-filter-context';
import { useDashboardOverlays } from '@/hooks/use-dashboard-overlays';
import {
  AppSidebar,
  DASHBOARD_TABS,
  type DashboardTab,
} from '@/components/dashboard/app-sidebar';
import { AppHeader } from '@/components/dashboard/app-header';
import { AmbientClinicalField } from '@/components/dashboard/ambient-clinical-field';
import { CommandPalette } from '@/components/dashboard/command-palette';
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
import { cn } from '@/lib/utils';

interface DashboardShellProps {
  topBanner?: React.ReactNode;
}

export function DashboardShell({
  topBanner,
}: DashboardShellProps = {}): React.ReactElement {
  const { state } = useSimulation();
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [rawSelectedFacilityId, setRawSelectedFacilityId] =
    useState<string>('all');
  const [rawHighlightedMedicineId, setRawHighlightedMedicineId] = useState<
    string | null
  >(null);

  const {
    activeOverlay,
    showStressPanel,
    exportTimestamp,
    toggleStressPanel,
    openOverlay,
    closeOverlay,
  } = useDashboardOverlays();
  const shellRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const hasMountedTabRef = useRef<boolean>(false);

  const selectedFacilityId = useMemo(() => {
    if (rawSelectedFacilityId === 'all') {
      return 'all';
    }
    return state.facilities.some((f) => f.id === rawSelectedFacilityId)
      ? rawSelectedFacilityId
      : 'all';
  }, [rawSelectedFacilityId, state.facilities]);

  const selectedFacility =
    selectedFacilityId !== 'all'
      ? state.facilities.find((f) => f.id === selectedFacilityId) ?? null
      : null;

  const highlightedMedicineId = useMemo(() => {
    if (!rawHighlightedMedicineId) {
      return null;
    }
    return state.medicines.some((m) => m.id === rawHighlightedMedicineId)
      ? rawHighlightedMedicineId
      : null;
  }, [rawHighlightedMedicineId, state.medicines]);

  const highlightedMedicine = highlightedMedicineId
    ? state.medicines.find((m) => m.id === highlightedMedicineId) ?? null
    : null;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent): void {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useGSAP(
    () => {
      const mm = withMotionPreference(() => {
        const tl = gsap.timeline({
          defaults: {
            ease: CLINICAL_EASE,
            clearProps: 'transform,opacity',
          },
        });
        tl.from('[data-entrance="header"]', {
          opacity: 0,
          y: -6,
          duration: CLINICAL_DURATION.fast,
        })
          .from(
            '[data-entrance="kpi"]',
            {
              opacity: 0,
              y: 8,
              duration: 0.28,
            },
            0.08
          )
          .from(
            '[data-entrance="view"]',
            {
              opacity: 0,
              y: 8,
              duration: 0.3,
            },
            0.14
          );
      });
      return () => mm.revert();
    },
    { scope: shellRef }
  );

  useGSAP(
    () => {
      if (!hasMountedTabRef.current) {
        hasMountedTabRef.current = true;
        return;
      }
      if (!viewRef.current) {
        return;
      }
      const mm = withMotionPreference(() => {
        if (!viewRef.current) {
          return;
        }
        gsap.fromTo(
          viewRef.current,
          { opacity: 0, y: 6 },
          {
            opacity: 1,
            y: 0,
            duration: CLINICAL_DURATION.fast,
            ease: CLINICAL_EASE,
            clearProps: 'transform,opacity',
            onComplete: () => ScrollTrigger.refresh(),
          }
        );
      });
      ScrollTrigger.refresh();
      return () => mm.revert();
    },
    { dependencies: [activeTab], scope: viewRef }
  );

  useGSAP(
    () => {
      if (!selectedFacility && !highlightedMedicine) {
        return;
      }
      const mm = withMotionPreference(() => {
        gsap.from('[data-filter-banner]', {
          opacity: 0,
          y: -4,
          duration: CLINICAL_DURATION.fast,
          ease: CLINICAL_EASE,
          clearProps: 'transform,opacity',
        });
      });
      return () => mm.revert();
    },
    {
      dependencies: [selectedFacility?.id, highlightedMedicine?.id],
      scope: shellRef,
    }
  );

  const facilityFilterValue = useMemo(
    () => ({
      selectedFacilityId,
      setSelectedFacilityId: setRawSelectedFacilityId,
      highlightedMedicineId,
      setHighlightedMedicineId: setRawHighlightedMedicineId,
    }),
    [selectedFacilityId, highlightedMedicineId]
  );

  return (
    <FacilityFilterProvider value={facilityFilterValue}>
      <div
        ref={shellRef}
        className="relative flex min-h-screen overflow-x-hidden bg-background text-foreground"
      >
        <AmbientClinicalField />

        <div className="relative z-10 flex min-w-0 flex-1">
          <AppSidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />

          <div className="flex min-w-0 flex-1 flex-col">
          {topBanner}
          <AppHeader
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenMobileNav={() => setMobileSidebarOpen(true)}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            showStressPanel={showStressPanel}
            onToggleStressPanel={toggleStressPanel}
            onOpenExportModal={() => openOverlay('export')}
            onOpenDatasetModal={() => openOverlay('dataset')}
            onOpenSaveModal={() => openOverlay('save')}
            onOpenHistoryDrawer={() => openOverlay('history')}
            onOpenAuditDrawer={() => openOverlay('audit')}
          />

          <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 sm:px-6">
            {selectedFacility || highlightedMedicine ? (
              <div
                data-filter-banner
                className="no-print flex flex-wrap items-center gap-2"
              >
                {selectedFacility ? (
                  <div className="flex flex-1 flex-wrap items-center justify-between gap-2 rounded-[10px] border border-clinical/35 bg-clinical/10 px-4 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Building2
                        className="h-3.5 w-3.5 text-clinical"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-foreground">
                        Scoped View:{' '}
                        <span className="metric-value text-clinical">
                          {selectedFacility.code}
                        </span>{' '}
                        — {selectedFacility.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRawSelectedFacilityId('all')}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      Clear Filter
                    </button>
                  </div>
                ) : null}

                {highlightedMedicine ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-signal/35 bg-signal/10 px-4 py-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Pill
                        className="h-3.5 w-3.5 text-signal"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-foreground">
                        Focused Medicine:{' '}
                        <span className="metric-value text-signal">
                          {highlightedMedicine.code}
                        </span>{' '}
                        — {highlightedMedicine.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRawHighlightedMedicineId(null)}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-secondary-foreground hover:text-foreground"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      Clear
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {showStressPanel ? <StressTestPanel /> : null}

            <KpiRibbon activeTab={activeTab} onSelectTab={setActiveTab} />

            {/* Mobile Operational View Switcher (Desktop uses Sidebar Rail) */}
            <nav
              aria-label="Mobile operational views"
              className="no-print flex flex-wrap gap-1 border-b border-border pb-2 lg:hidden"
            >
              {DASHBOARD_TABS.map((tab) => {
                const isActive = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'rounded-[8px] px-3 py-1.5 text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-surface-elevated text-clinical'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {tab.shortLabel}
                  </button>
                );
              })}
            </nav>

            <div ref={viewRef} data-entrance="view">
              {activeTab === 'overview' ? <NetworkOverview /> : null}
              {activeTab === 'expiry' ? <ExpiryLedger /> : null}
              {activeTab === 'redistribution' ? <RedistributionQueue /> : null}
              {activeTab === 'procurement' ? <ProcurementGap /> : null}
            </div>

            <AiDecisionBrief />
          </main>
          </div>
        </div>

        {commandPaletteOpen ? (
          <CommandPalette
            open
            onClose={() => setCommandPaletteOpen(false)}
            onSelectTab={setActiveTab}
            onToggleStressPanel={toggleStressPanel}
            onOpenDatasetModal={() => openOverlay('dataset')}
            onOpenSaveModal={() => openOverlay('save')}
            onOpenHistoryDrawer={() => openOverlay('history')}
            onOpenAuditDrawer={() => openOverlay('audit')}
            onOpenExportModal={() => openOverlay('export')}
          />
        ) : null}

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
    </FacilityFilterProvider>
  );
}
