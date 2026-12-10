'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { runContinuityPipeline } from '@/engine';
import {
  buildSimulationStateFromDataset,
  type FacilityInventory,
} from '@/lib/ingestion';
import {
  type DashboardScenarioId,
  getDashboardScenario,
} from '@/lib/scenarios';
import {
  applyStressConfig,
  computeStressDelta,
  DEFAULT_STRESS_CONFIG,
  isStressConfigActive,
  type StressDelta,
  type StressTestConfig,
} from '@/lib/stress-test';
import type {
  DecisionBrief,
  PipelineResult,
  SimulationState,
} from '@/types/supply-chain';

export interface DatasetSnapshotInput {
  id: string;
  name: string;
  payload: FacilityInventory[];
}

export interface ScenarioSnapshotInput {
  id: string;
  slug: string;
  title: string;
  datasetId: string | null;
  stressConfig: StressTestConfig;
  baselineResult: PipelineResult;
  stressedResult: PipelineResult;
  latestBrief: DecisionBrief | null;
  isPublicShare: boolean;
  createdAt: string | Date;
}

interface SimulationContextValue {
  readOnly: boolean;
  activeScenarioId: DashboardScenarioId;
  activeScenarioName: string;
  activeScenarioDescription: string;
  activeDatasetId: string | null;
  activeDatasetName: string | null;
  state: SimulationState;
  stressedState: SimulationState;
  rejectedTransferIds: string[];
  baselinePipelineResult: PipelineResult;
  pipelineResult: PipelineResult;
  stressConfig: StressTestConfig;
  isStressActive: boolean;
  stressDelta: StressDelta;
  latestBrief: DecisionBrief | null;
  stateRevision: number;
  selectScenario: (id: DashboardScenarioId) => void;
  setDemandMultiplier: (multiplier: number) => void;
  setStressConfig: (config: StressTestConfig) => void;
  resetStressConfig: () => void;
  setLatestBrief: (brief: DecisionBrief | null) => void;
  approveTransfer: (proposalId: string) => void;
  rejectTransfer: (proposalId: string) => void;
  resetSimulation: () => void;
  loadDataset: (dataset: DatasetSnapshotInput) => void;
  saveScenario: (title: string) => Promise<ScenarioSnapshotInput>;
  hydrateFromSnapshot: (
    scenario: ScenarioSnapshotInput,
    dataset?: DatasetSnapshotInput | null
  ) => void;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

export function SimulationProvider({
  children,
  initialSnapshot,
  initialDataset,
  readOnly = false,
}: {
  children: React.ReactNode;
  initialSnapshot?: ScenarioSnapshotInput;
  initialDataset?: DatasetSnapshotInput | null;
  readOnly?: boolean;
}): React.ReactElement {
  const [activeScenarioId, setActiveScenarioId] =
    useState<DashboardScenarioId>('baseline-network');
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(
    initialSnapshot?.datasetId ?? null
  );
  const [activeDatasetName, setActiveDatasetName] = useState<string | null>(
    initialDataset?.name ?? (initialSnapshot ? initialSnapshot.title : null)
  );
  const [state, setState] = useState<SimulationState>(() =>
    initialDataset
      ? buildSimulationStateFromDataset(
          initialDataset.name,
          initialDataset.payload
        )
      : getDashboardScenario('baseline-network').state
  );
  const [stressConfig, setStressConfigState] = useState<StressTestConfig>(
    initialSnapshot?.stressConfig ?? DEFAULT_STRESS_CONFIG
  );
  const [rejectedTransferIds, setRejectedTransferIds] = useState<string[]>([]);
  const [latestBrief, setLatestBrief] = useState<DecisionBrief | null>(
    initialSnapshot?.latestBrief ?? null
  );
  const [hydratedSnapshot, setHydratedSnapshot] =
    useState<ScenarioSnapshotInput | null>(initialSnapshot ?? null);
  const [stateRevision, setStateRevision] = useState<number>(0);

  const selectScenario = useCallback(
    (id: DashboardScenarioId): void => {
      if (readOnly) return;
      const scenario = getDashboardScenario(id);
      setActiveScenarioId(id);
      setActiveDatasetId(null);
      setActiveDatasetName(null);
      setHydratedSnapshot(null);
      setState(scenario.state);
      setRejectedTransferIds([]);
      setStateRevision((r) => r + 1);
    },
    [readOnly]
  );

  const setDemandMultiplier = useCallback(
    (multiplier: number): void => {
      if (readOnly) return;
      const clamped = Math.min(2.5, Math.max(0.5, Number(multiplier.toFixed(2))));
      setHydratedSnapshot(null);
      setState((prev) => ({
        ...prev,
        modifiers: {
          ...prev.modifiers,
          demandMultiplier: clamped,
        },
      }));
      setStateRevision((r) => r + 1);
    },
    [readOnly]
  );

  const setStressConfig = useCallback(
    (config: StressTestConfig): void => {
      if (readOnly) return;
      setHydratedSnapshot(null);
      setStressConfigState(config);
      setStateRevision((r) => r + 1);
    },
    [readOnly]
  );

  const resetStressConfig = useCallback((): void => {
    if (readOnly) return;
    setHydratedSnapshot(null);
    setStressConfigState(DEFAULT_STRESS_CONFIG);
    setStateRevision((r) => r + 1);
  }, [readOnly]);

  const approveTransfer = useCallback(
    (proposalId: string): void => {
      if (readOnly) return;
      setHydratedSnapshot(null);
      setState((prev) => {
        if (prev.approvedTransferIds.includes(proposalId)) {
          return prev;
        }
        return {
          ...prev,
          approvedTransferIds: [...prev.approvedTransferIds, proposalId],
        };
      });
      setRejectedTransferIds((prev) => prev.filter((id) => id !== proposalId));
      setStateRevision((r) => r + 1);
    },
    [readOnly]
  );

  const rejectTransfer = useCallback(
    (proposalId: string): void => {
      if (readOnly) return;
      setHydratedSnapshot(null);
      setState((prev) => ({
        ...prev,
        approvedTransferIds: prev.approvedTransferIds.filter(
          (id) => id !== proposalId
        ),
      }));
      setRejectedTransferIds((prev) =>
        prev.includes(proposalId) ? prev : [...prev, proposalId]
      );
      setStateRevision((r) => r + 1);
    },
    [readOnly]
  );

  const resetSimulation = useCallback((): void => {
    if (readOnly) return;
    const scenario = getDashboardScenario(activeScenarioId);
    setActiveDatasetId(null);
    setActiveDatasetName(null);
    setHydratedSnapshot(null);
    setState(scenario.state);
    setStressConfigState(DEFAULT_STRESS_CONFIG);
    setRejectedTransferIds([]);
    setLatestBrief(null);
    setStateRevision((r) => r + 1);
  }, [activeScenarioId, readOnly]);

  const loadDataset = useCallback(
    (dataset: DatasetSnapshotInput): void => {
      if (readOnly) return;
      const nextState = buildSimulationStateFromDataset(
        dataset.name,
        dataset.payload
      );
      setActiveDatasetId(dataset.id);
      setActiveDatasetName(dataset.name);
      setHydratedSnapshot(null);
      setState(nextState);
      setRejectedTransferIds([]);
      setLatestBrief(null);
      setStateRevision((r) => r + 1);
    },
    [readOnly]
  );

  const hydrateFromSnapshot = useCallback(
    (
      scenario: ScenarioSnapshotInput,
      dataset?: DatasetSnapshotInput | null
    ): void => {
      setActiveScenarioId('baseline-network');
      setActiveDatasetId(scenario.datasetId);
      setActiveDatasetName(dataset?.name ?? scenario.title);
      setState(
        dataset
          ? buildSimulationStateFromDataset(dataset.name, dataset.payload)
          : getDashboardScenario('baseline-network').state
      );
      setStressConfigState(scenario.stressConfig);
      setLatestBrief(scenario.latestBrief);
      setHydratedSnapshot(scenario);
      setRejectedTransferIds([]);
      setStateRevision((r) => r + 1);
    },
    []
  );

  const isStressActive = useMemo(
    () => isStressConfigActive(stressConfig),
    [stressConfig]
  );

  const computedBaselineResult = useMemo(
    () => runContinuityPipeline(state),
    [state]
  );

  const baselinePipelineResult =
    hydratedSnapshot?.baselineResult ?? computedBaselineResult;

  const stressedState = useMemo(
    () => applyStressConfig(state, stressConfig),
    [state, stressConfig]
  );

  const computedPipelineResult = useMemo(
    () =>
      isStressActive
        ? runContinuityPipeline(stressedState)
        : computedBaselineResult,
    [isStressActive, stressedState, computedBaselineResult]
  );

  const pipelineResult =
    hydratedSnapshot?.stressedResult ?? computedPipelineResult;

  const stressDelta = useMemo(
    () => computeStressDelta(baselinePipelineResult, pipelineResult),
    [baselinePipelineResult, pipelineResult]
  );

  const activeScenario = getDashboardScenario(activeScenarioId);

  const saveScenario = useCallback(
    async (title: string): Promise<ScenarioSnapshotInput> => {
      const response = await fetch('/api/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          datasetId: activeDatasetId,
          stressConfig,
          baselineResult: baselinePipelineResult,
          stressedResult: pipelineResult,
          latestBrief,
        }),
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errBody.error ?? `Failed to save scenario (${response.status})`
        );
      }

      const data = (await response.json()) as {
        scenario: ScenarioSnapshotInput;
      };
      return data.scenario;
    },
    [
      activeDatasetId,
      stressConfig,
      baselinePipelineResult,
      pipelineResult,
      latestBrief,
    ]
  );

  const activeScenarioName = activeDatasetName
    ? `${activeDatasetName}`
    : activeScenario.name;
  const activeScenarioDescription = activeDatasetName
    ? `Loaded dataset "${activeDatasetName}" (${state.facilities.length} facilities).`
    : activeScenario.description;

  const value = useMemo<SimulationContextValue>(
    () => ({
      readOnly,
      activeScenarioId,
      activeScenarioName,
      activeScenarioDescription,
      activeDatasetId,
      activeDatasetName,
      state,
      stressedState,
      rejectedTransferIds,
      baselinePipelineResult,
      pipelineResult,
      stressConfig,
      isStressActive,
      stressDelta,
      latestBrief,
      stateRevision,
      selectScenario,
      setDemandMultiplier,
      setStressConfig,
      resetStressConfig,
      setLatestBrief,
      approveTransfer,
      rejectTransfer,
      resetSimulation,
      loadDataset,
      saveScenario,
      hydrateFromSnapshot,
    }),
    [
      readOnly,
      activeScenarioId,
      activeScenarioName,
      activeScenarioDescription,
      activeDatasetId,
      activeDatasetName,
      state,
      stressedState,
      rejectedTransferIds,
      baselinePipelineResult,
      pipelineResult,
      stressConfig,
      isStressActive,
      stressDelta,
      latestBrief,
      stateRevision,
      selectScenario,
      setDemandMultiplier,
      setStressConfig,
      resetStressConfig,
      approveTransfer,
      rejectTransfer,
      resetSimulation,
      loadDataset,
      saveScenario,
      hydrateFromSnapshot,
    ]
  );

  return (
    <SimulationContext.Provider value={value}>
      {children}
    </SimulationContext.Provider>
  );
}

export function useSimulation(): SimulationContextValue {
  const ctx = useContext(SimulationContext);
  if (!ctx) {
    throw new Error('useSimulation must be used within a SimulationProvider');
  }
  return ctx;
}
