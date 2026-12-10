import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import type { SimulationState } from '@/types/supply-chain';

export type DashboardScenarioId =
  | 'baseline-network'
  | 'dengue-monsoon-surge'
  | 'cold-chain-disruption'
  | 'imminent-expiry-crisis';

export interface DashboardScenario {
  id: DashboardScenarioId;
  name: string;
  shortLabel: string;
  description: string;
  state: SimulationState;
}

export const DASHBOARD_SCENARIOS: DashboardScenario[] = [
  {
    id: 'baseline-network',
    name: 'Baseline Network',
    shortLabel: 'Baseline',
    description:
      'Standard demand with immediate FEFO redistribution opportunity from Facility B to Facility A.',
    state: {
      ...CHALLENGE_BASELINE_STATE,
      scenarioId: 'baseline-network',
    },
  },
  {
    id: 'dengue-monsoon-surge',
    name: 'Dengue / Monsoon Surge',
    shortLabel: 'Monsoon Surge',
    description:
      '1.8x regional demand spike with +3d supplier lead-time delays on rural corridors.',
    state: {
      ...CHALLENGE_BASELINE_STATE,
      scenarioId: 'dengue-monsoon-surge',
      modifiers: {
        demandMultiplier: 1.8,
        extraTransitDays: 1,
        donorStockShockPercent: 0,
        extraLeadTimeDays: 3,
      },
    },
  },
  {
    id: 'cold-chain-disruption',
    name: 'Cold-Chain Disruption',
    shortLabel: 'Cold-Chain Outage',
    description:
      'Refrigerated corridor outage between FAC-B and FAC-C forcing constrained biologic routing.',
    state: {
      ...CHALLENGE_BASELINE_STATE,
      scenarioId: 'cold-chain-disruption',
      transitRoutes: CHALLENGE_BASELINE_STATE.transitRoutes.map((route) =>
        (route.fromFacilityId === 'FAC-B' && route.toFacilityId === 'FAC-C') ||
        (route.fromFacilityId === 'FAC-C' && route.toFacilityId === 'FAC-B')
          ? { ...route, coldChainSupported: false }
          : route
      ),
    },
  },
  {
    id: 'imminent-expiry-crisis',
    name: 'Imminent Expiry Crisis',
    shortLabel: 'Expiry Crisis',
    description:
      'Accelerated shelf-life compression at Facility B requiring urgent FEFO transfer before waste.',
    state: {
      ...CHALLENGE_BASELINE_STATE,
      scenarioId: 'imminent-expiry-crisis',
      batches: CHALLENGE_BASELINE_STATE.batches.map((batch) =>
        batch.id === 'BAT-X-B1'
          ? { ...batch, expiryDaysFromNow: 10 }
          : batch.id === 'BAT-Z-C1'
            ? { ...batch, expiryDaysFromNow: 12 }
            : batch
      ),
    },
  },
];

export function getDashboardScenario(
  id: DashboardScenarioId
): DashboardScenario {
  const found = DASHBOARD_SCENARIOS.find((s) => s.id === id);
  return found ?? DASHBOARD_SCENARIOS[0]!;
}
