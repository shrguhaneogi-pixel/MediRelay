import { z } from 'zod';

// ============================================================================
// Core Domain Entities
// ============================================================================

/**
 * Facility identifier code for the 3-node regional distribution network.
 */
export type FacilityCode = 'FAC-A' | 'FAC-B' | 'FAC-C';

/**
 * A healthcare facility or regional medical depot in the continuity network.
 */
export interface Facility {
  /** Unique internal identifier (e.g. 'FAC-A'). */
  id: string;
  /** Standardized facility code. */
  code: FacilityCode;
  /** Human-readable facility name. */
  name: string;
  /** Geographic region or district. */
  region: string;
  /** Whether the facility has validated cold-chain storage. */
  coldChainCapable: boolean;
  /** Normalized 0–100 coordinates for SVG network graph layout. */
  coordinates: {
    x: number;
    y: number;
  };
}

/**
 * Essential medicine tracked across the facility network.
 */
export interface Medicine {
  /** Unique internal identifier (e.g. 'MED-X'). */
  id: string;
  /** Standardized medicine code. */
  code: string;
  /** Generic / clinical name. */
  name: string;
  /** Therapeutic category. */
  category: string;
  /** Dispensing unit (e.g. 'tablets', 'vials', 'packs'). */
  unit: string;
  /** Whether cold-chain handling is mandatory during storage and transit. */
  requiresColdChain: boolean;
  /** Minimum usable shelf-life buffer (days) required upon arrival at a receiving facility. */
  minimumUsableBufferDays: number;
  /** Default supplier procurement lead time in days. */
  defaultLeadTimeDays: number;
  /** Unit cost in USD for procurement valuation. */
  unitCostUsd: number;
  /** True for the 3 core challenge medicines (X, Y, Z). */
  isChallengeCore: boolean;
}

/**
 * Physical inventory lot at a specific facility with deterministic relative expiry.
 */
export interface Batch {
  /** Unique batch identifier. */
  id: string;
  /** Lot / batch tracking number. */
  batchNumber: string;
  /** Facility currently holding this batch. */
  facilityId: string;
  /** Medicine contained in this batch. */
  medicineId: string;
  /** Current stock quantity in dispensing units. */
  quantity: number;
  /**
   * Integer days remaining until expiry relative to SimulationState.referenceDate.
   * Values <= 0 indicate expired stock.
   */
  expiryDaysFromNow: number;
  /** Days elapsed since this batch was received at the facility. */
  receivedDaysAgo: number;
}

/**
 * Confirmed or in-transit supplier purchase order.
 */
export interface PurchaseOrder {
  /** Unique purchase order identifier. */
  id: string;
  /** Destination facility ID. */
  facilityId: string;
  /** Ordered medicine ID. */
  medicineId: string;
  /** Ordered quantity in dispensing units. */
  quantity: number;
  /** Expected days until arrival relative to SimulationState.referenceDate. */
  expectedArrivalDays: number;
  /** Current fulfillment status. */
  status: 'confirmed' | 'in_transit';
}

/**
 * Historical and baseline consumption profile for a facility-medicine pair.
 */
export interface ConsumptionProfile {
  /** Facility ID. */
  facilityId: string;
  /** Medicine ID. */
  medicineId: string;
  /** 7-day rolling average daily consumption (units/day). */
  avgDailyConsumption7d: number;
  /** 30-day rolling average daily consumption (units/day). */
  avgDailyConsumption30d: number;
  /** Target safety stock buffer in days of demand. */
  safetyStockDays: number;
  /** At least 14 days of historical daily usage for trend charts. */
  historicalDailyUsage: readonly number[];
}

/**
 * Directed inter-facility transit corridor.
 */
export interface TransitRoute {
  /** Origin facility ID. */
  fromFacilityId: string;
  /** Destination facility ID. */
  toFacilityId: string;
  /** Baseline transit duration in days. */
  transitDays: number;
  /** Whether refrigerated cold-chain transport is available on this route. */
  coldChainSupported: boolean;
  /** Route distance in kilometers. */
  distanceKm: number;
}

// ============================================================================
// Simulation State & Assumptions
// ============================================================================

/**
 * Category of a documented simulation assumption.
 */
export type AssumptionCategory =
  | 'consumption'
  | 'expiry'
  | 'transit'
  | 'procurement'
  | 'cold_chain';

/**
 * Explicit, user-visible documentation of a non-prompt simulation parameter.
 */
export interface SimulationAssumption {
  /** Unique assumption identifier. */
  id: string;
  /** Domain category. */
  category: AssumptionCategory;
  /** Short human-readable label. */
  label: string;
  /** Detailed explanation of the assumed value and rationale. */
  detail: string;
}

/**
 * Interactive what-if modifiers applied on top of baseline simulation data.
 */
export interface SimulationModifiers {
  /** Multiplier applied to daily demand (default 1). */
  demandMultiplier: number;
  /** Additional transit days added to inter-facility routes (default 0). */
  extraTransitDays: number;
  /** Percentage shock reducing available donor stock (0–80, default 0). */
  donorStockShockPercent: number;
  /** Additional supplier lead-time days (default 0). */
  extraLeadTimeDays: number;
}

/**
 * Preconfigured stress-test scenario preset.
 */
export interface ScenarioPreset {
  /** Preset identifier. */
  id: 'challenge-baseline' | 'outbreak-surge' | 'supply-disruption';
  /** Display name. */
  name: string;
  /** Concise description of the scenario conditions. */
  description: string;
  /** Modifiers applied when this preset is active. */
  modifiers: SimulationModifiers;
}

/**
 * Complete deterministic input state for the Medicine Continuity Engine.
 */
export interface SimulationState {
  /** Active scenario identifier. */
  scenarioId: string;
  /** Semantic version of the scenario dataset. */
  scenarioVersion: string;
  /** ISO date string serving as Day 0 reference. */
  referenceDate: string;
  /** Facilities in the network. */
  facilities: Facility[];
  /** Medicines tracked in the network. */
  medicines: Medicine[];
  /** Physical inventory batches. */
  batches: Batch[];
  /** Facility-medicine consumption profiles. */
  consumptionProfiles: ConsumptionProfile[];
  /** Inter-facility transit routes. */
  transitRoutes: TransitRoute[];
  /** Active supplier purchase orders. */
  purchaseOrders: PurchaseOrder[];
  /** IDs of transfer proposals approved by an authorized operator. */
  approvedTransferIds: string[];
  /** Active what-if simulation modifiers. */
  modifiers: SimulationModifiers;
  /** Documented simulation assumptions. */
  assumptions: SimulationAssumption[];
}

// ============================================================================
// Deterministic Engine Output Contracts (Implemented in Phase 1)
// ============================================================================

/**
 * Continuity risk classification.
 */
export type RiskLevel = 'critical' | 'warning' | 'healthy';

/**
 * Stockout runway forecast for a facility-medicine pair.
 */
export interface StockoutForecast {
  facilityId: string;
  medicineId: string;
  usableStock: number;
  expiredStock: number;
  weightedDailyDemand: number;
  /** Days of stock remaining, or null when weightedDailyDemand is 0. */
  daysOfStock: number | null;
  effectiveLeadTimeDays: number;
  riskLevel: RiskLevel;
  stockoutBeforeReplenishment: boolean;
}

/**
 * FEFO batch-level expiry projection.
 */
export interface BatchExpiryProjection {
  batchId: string;
  batchNumber: string;
  facilityId: string;
  medicineId: string;
  quantity: number;
  expiryDaysFromNow: number;
  projectedConsumedBeforeExpiry: number;
  excessUnitsAtRisk: number;
  isExpired: boolean;
}

/**
 * Approval lifecycle state for a proposed inter-facility transfer.
 */
export type TransferStatus = 'proposed' | 'approved' | 'rejected';

/**
 * Proposed FEFO-aware inter-facility stock redistribution.
 */
export interface TransferProposal {
  id: string;
  medicineId: string;
  batchId: string;
  fromFacilityId: string;
  toFacilityId: string;
  quantity: number;
  transitDays: number;
  remainingShelfLifeOnArrivalDays: number;
  donorSafetyStockFloor: number;
  donorRemainingAfterTransfer: number;
  expiryUnitsSaved: number;
  priorityScore: number;
  status: TransferStatus;
  requiresColdChain: boolean;
  rationaleFacts: string[];
}

/**
 * Supplier procurement recommendation accounting for approved transfers and open POs.
 */
export interface ProcurementRecommendation {
  facilityId: string;
  medicineId: string;
  targetStockForLeadTime: number;
  safetyStockUnits: number;
  usableCurrentStock: number;
  /** Sum of approved incoming transfers ONLY. */
  confirmedIncomingTransfers: number;
  existingPurchaseOrders: number;
  recommendedOrderQty: number;
  urgency: RiskLevel;
  effectiveLeadTimeDays: number;
}

/**
 * Aggregated deterministic output from the Medicine Continuity Engine.
 */
export interface PipelineResult {
  forecasts: StockoutForecast[];
  expiryProjections: BatchExpiryProjection[];
  transferProposals: TransferProposal[];
  procurementRecommendations: ProcurementRecommendation[];
  summary: {
    criticalStockoutsCount: number;
    totalExpiringUnitsAtRisk: number;
    expiringUnitsSavedByProposals: number;
    totalProposedTransferUnits: number;
    totalApprovedTransferUnits: number;
    totalProcurementGapUnits: number;
  };
}

// ============================================================================
// AI Decision Brief Contract (Phase 3 Interpretive Boundary)
// ============================================================================

/**
 * Strict Zod schema for the interpretive AI Decision Brief.
 * Gemini may only explain deterministic engine outputs and never modify quantities.
 */
export const DecisionBriefSchema = z.object({
  executiveSummary: z.string(),
  rootCauses: z.array(
    z.object({
      facilityId: z.string(),
      medicineId: z.string(),
      explanation: z.string(),
    })
  ),
  recommendedActions: z.array(
    z.object({
      priority: z.enum(['immediate', 'short_term', 'monitor']),
      action: z.string(),
      tradeOff: z.string(),
    })
  ),
  alternativeStrategies: z.array(z.string()),
  operationalNotes: z.array(z.string()),
  authorizationNotice: z.string(),
  source: z.enum(['gemini', 'deterministic_fallback']),
});

/**
 * Inferred TypeScript type for the AI Decision Brief.
 */
export type DecisionBrief = z.infer<typeof DecisionBriefSchema>;
