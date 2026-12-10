'use client';

import { useCallback, useState } from 'react';

export type DashboardOverlay =
  | 'export'
  | 'dataset'
  | 'save'
  | 'history'
  | 'audit'
  | null;

export interface DashboardOverlaysState {
  activeOverlay: DashboardOverlay;
  showStressPanel: boolean;
  exportTimestamp: string;
  toggleStressPanel: () => void;
  openOverlay: (overlay: Exclude<DashboardOverlay, null>) => void;
  closeOverlay: () => void;
}

export function useDashboardOverlays(): DashboardOverlaysState {
  const [activeOverlay, setActiveOverlay] = useState<DashboardOverlay>(null);
  const [showStressPanel, setShowStressPanel] = useState<boolean>(false);
  const [exportTimestamp, setExportTimestamp] = useState<string>('');

  const toggleStressPanel = useCallback((): void => {
    setShowStressPanel((prev) => !prev);
  }, []);

  const openOverlay = useCallback(
    (overlay: Exclude<DashboardOverlay, null>): void => {
      if (overlay === 'export') {
        setExportTimestamp(new Date().toISOString());
      }
      setActiveOverlay(overlay);
    },
    []
  );

  const closeOverlay = useCallback((): void => {
    setActiveOverlay(null);
  }, []);

  return {
    activeOverlay,
    showStressPanel,
    exportTimestamp,
    toggleStressPanel,
    openOverlay,
    closeOverlay,
  };
}
