'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CornerDownLeft,
  FileDown,
  FileUp,
  History,
  LayoutGrid,
  Pill,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import {
  DASHBOARD_TABS,
  type DashboardTab,
} from '@/components/dashboard/app-sidebar';
import { useSimulation } from '@/context/simulation-context';
import { useFacilityFilter } from '@/context/facility-filter-context';
import { useDialogEscape } from '@/hooks/use-dialog-escape';
import {
  DASHBOARD_SCENARIOS,
  type DashboardScenarioId,
} from '@/lib/scenarios';
import { cn } from '@/lib/utils';

interface CommandItem {
  id: string;
  group: 'Navigation' | 'Facilities' | 'Medicines' | 'Scenarios' | 'Actions';
  label: string;
  detail: string;
  keywords: string;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectTab: (tab: DashboardTab) => void;
  onToggleStressPanel: () => void;
  onOpenDatasetModal: () => void;
  onOpenSaveModal: () => void;
  onOpenHistoryDrawer: () => void;
  onOpenAuditDrawer: () => void;
  onOpenExportModal: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onSelectTab,
  onToggleStressPanel,
  onOpenDatasetModal,
  onOpenSaveModal,
  onOpenHistoryDrawer,
  onOpenAuditDrawer,
  onOpenExportModal,
}: CommandPaletteProps): React.ReactElement | null {
  const { readOnly, state, pipelineResult, selectScenario } = useSimulation();
  const { setSelectedFacilityId, setHighlightedMedicineId } =
    useFacilityFilter();
  const [query, setQuery] = useState<string>('');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useDialogEscape(open, onClose);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    return () => {
      window.clearTimeout(timer);
      previouslyFocusedRef.current?.focus();
    };
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];

    for (const tab of DASHBOARD_TABS) {
      list.push({
        id: `nav-${tab.id}`,
        group: 'Navigation',
        label: tab.label,
        detail: tab.description,
        keywords: `${tab.label} ${tab.shortLabel} view tab`,
        onSelect: () => {
          onSelectTab(tab.id);
          onClose();
        },
      });
    }

    list.push({
      id: 'fac-all',
      group: 'Facilities',
      label: 'All Facilities (Network Scope)',
      detail: `Show all ${state.facilities.length} facilities across telemetry views`,
      keywords: 'all facilities network reset filter',
      onSelect: () => {
        setSelectedFacilityId('all');
        onClose();
      },
    });

    for (const fac of state.facilities) {
      list.push({
        id: `fac-${fac.id}`,
        group: 'Facilities',
        label: `${fac.code} — ${fac.name}`,
        detail: `${fac.region}${fac.coldChainCapable ? ' · Cold-chain capable' : ''}`,
        keywords: `${fac.code} ${fac.name} ${fac.region} facility`,
        onSelect: () => {
          setSelectedFacilityId(fac.id);
          onSelectTab('overview');
          onClose();
        },
      });
    }

    for (const med of state.medicines) {
      const medForecasts = pipelineResult.forecasts.filter(
        (f) => f.medicineId === med.id
      );
      const criticalCount = medForecasts.filter(
        (f) => f.riskLevel === 'critical'
      ).length;
      const totalUsable = medForecasts.reduce((s, f) => s + f.usableStock, 0);

      list.push({
        id: `med-${med.id}`,
        group: 'Medicines',
        label: `${med.code} · ${med.name}`,
        detail: `${totalUsable} ${med.unit} usable · ${criticalCount} critical facilities`,
        keywords: `${med.code} ${med.name} ${med.category} medicine`,
        onSelect: () => {
          setHighlightedMedicineId(med.id);
          onSelectTab('overview');
          onClose();
        },
      });
    }

    if (!readOnly) {
      for (const scenario of DASHBOARD_SCENARIOS) {
        list.push({
          id: `scen-${scenario.id}`,
          group: 'Scenarios',
          label: `Load Preset: ${scenario.name}`,
          detail: scenario.description,
          keywords: `${scenario.name} ${scenario.shortLabel} preset scenario`,
          onSelect: () => {
            selectScenario(scenario.id as DashboardScenarioId);
            onClose();
          },
        });
      }

      list.push(
        {
          id: 'act-stress',
          group: 'Actions',
          label: 'Toggle Stress Test Panel',
          detail: 'Adjust lead-time shocks, demand surges, and facility isolation',
          keywords: 'stress test what-if simulation shock',
          onSelect: () => {
            onToggleStressPanel();
            onClose();
          },
        },
        {
          id: 'act-dataset',
          group: 'Actions',
          label: 'Upload Facility Inventory Dataset',
          detail: 'Ingest CSV or JSON facility feed',
          keywords: 'upload dataset csv json ingest',
          onSelect: () => {
            onOpenDatasetModal();
            onClose();
          },
        },
        {
          id: 'act-save',
          group: 'Actions',
          label: 'Save Scenario Snapshot',
          detail: 'Persist baseline and stressed pipeline snapshot',
          keywords: 'save scenario snapshot persist',
          onSelect: () => {
            onOpenSaveModal();
            onClose();
          },
        },
        {
          id: 'act-history',
          group: 'Actions',
          label: 'Open Saved Scenario History',
          detail: 'Browse saved snapshots and generate share links',
          keywords: 'history saved scenarios share',
          onSelect: () => {
            onOpenHistoryDrawer();
            onClose();
          },
        }
      );
    }

    list.push(
      {
        id: 'act-audit',
        group: 'Actions',
        label: 'Open Audit Trail & Runtime Status',
        detail: 'Inspect storage, rate-limit, alert mode, and audit events',
        keywords: 'audit trail runtime health log',
        onSelect: () => {
          onOpenAuditDrawer();
          onClose();
        },
      },
      {
        id: 'act-export',
        group: 'Actions',
        label: 'Export Clinical Shift Handoff',
        detail: 'Download Markdown, CSV queue, JSON audit, or print PDF',
        keywords: 'export handoff csv markdown json pdf',
        onSelect: () => {
          onOpenExportModal();
          onClose();
        },
      }
    );

    return list;
  }, [
    state.facilities,
    state.medicines,
    pipelineResult.forecasts,
    readOnly,
    onSelectTab,
    onClose,
    setSelectedFacilityId,
    setHighlightedMedicineId,
    selectScenario,
    onToggleStressPanel,
    onOpenDatasetModal,
    onOpenSaveModal,
    onOpenHistoryDrawer,
    onOpenAuditDrawer,
    onOpenExportModal,
  ]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return items;
    }
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  const safeIndex =
    filteredItems.length > 0
      ? Math.min(activeIndex, filteredItems.length - 1)
      : 0;

  const activeItem = filteredItems[safeIndex];
  const activeDescendantId = activeItem ? `cmd-option-${activeItem.id}` : undefined;

  useEffect(() => {
    if (!open) {
      return;
    }
    const el = optionRefs.current[safeIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [open, safeIndex, filteredItems.length]);

  if (!open) {
    return null;
  }

  function getGroupIcon(group: CommandItem['group']): React.ReactElement {
    switch (group) {
      case 'Navigation':
        return <LayoutGrid className="h-3.5 w-3.5 text-clinical" aria-hidden="true" />;
      case 'Facilities':
        return <Building2 className="h-3.5 w-3.5 text-signal" aria-hidden="true" />;
      case 'Medicines':
        return <Pill className="h-3.5 w-3.5 text-healthy" aria-hidden="true" />;
      case 'Scenarios':
        return <SlidersHorizontal className="h-3.5 w-3.5 text-warning" aria-hidden="true" />;
      case 'Actions':
        return <Zap className="h-3.5 w-3.5 text-signal" aria-hidden="true" />;
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filteredItems.length === 0
          ? 0
          : (prev - 1 + filteredItems.length) % filteredItems.length
      );
    } else if (e.key === 'Enter') {
      const selected = filteredItems[safeIndex];
      if (selected) {
        e.preventDefault();
        selected.onSelect();
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global command palette"
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-background/75 p-4 pt-16 sm:pt-24"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="overlay-surface flex w-full max-w-xl flex-col overflow-hidden rounded-[12px] border border-border-strong">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search
            className="h-4 w-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={true}
            aria-controls="command-palette-listbox"
            aria-activedescendant={activeDescendantId}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Jump to facility, medicine, operational view, or command..."
            aria-label="Search commands, facilities, and medicines"
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-[8px] border border-border bg-surface-elevated p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filteredItems.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              No matching views, facilities, medicines, or commands.
            </p>
          ) : (
            <ul
              id="command-palette-listbox"
              role="listbox"
              aria-label="Command results"
              className="space-y-0.5"
            >
              {filteredItems.map((item, idx) => {
                const isSelected = idx === safeIndex;
                return (
                  <li key={item.id}>
                    <button
                      ref={(el) => {
                        optionRefs.current[idx] = el;
                      }}
                      id={`cmd-option-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-[8px] px-3 py-2 text-left transition-colors',
                        isSelected
                          ? 'bg-surface-elevated text-foreground'
                          : 'text-secondary-foreground hover:bg-surface-elevated/60'
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-border bg-background">
                          {getGroupIcon(item.group)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-foreground">
                            {item.label}
                          </div>
                          <div className="truncate text-[11px] text-muted-foreground">
                            {item.detail}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {item.group}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-background/60 px-4 py-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
              Select
            </span>
            <span className="inline-flex items-center gap-1">
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
              ↑↓ Navigate
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10px]">
            <FileUp className="h-3 w-3" aria-hidden="true" />
            <History className="h-3 w-3" aria-hidden="true" />
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            <FileDown className="h-3 w-3" aria-hidden="true" />
            <span>ESC close</span>
          </div>
        </div>
      </div>
    </div>
  );
}
