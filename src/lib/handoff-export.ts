import type { StressDelta, StressTestConfig } from '@/lib/stress-test';
import type {
  DecisionBrief,
  PipelineResult,
  SimulationState,
} from '@/types/supply-chain';

export interface HandoffPayload {
  generatedAt: string;
  scenarioName: string;
  state: SimulationState;
  stressConfig: StressTestConfig;
  isStressActive: boolean;
  stressDelta: StressDelta;
  pipelineResult: PipelineResult;
  brief: DecisionBrief | null;
}

const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

function neutralizeCsvFormula(value: string): string {
  return CSV_FORMULA_PREFIX_RE.test(value) ? `'${value}` : value;
}

function escapeCsvField(value: string | number): string {
  const raw = String(value);
  const str = typeof value === 'string' ? neutralizeCsvFormula(raw) : raw;
  if (
    str.includes('"') ||
    str.includes(',') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildHandoffMarkdown(payload: HandoffPayload): string {
  const {
    generatedAt,
    scenarioName,
    state,
    stressConfig,
    isStressActive,
    stressDelta,
    pipelineResult,
    brief,
  } = payload;

  const lines: string[] = [
    `# MediRelay AI — Clinical Shift Handoff Report`,
    ``,
    `- **Generated:** ${generatedAt}`,
    `- **Active Scenario:** ${scenarioName}`,
    `- **Demand Multiplier:** ${state.modifiers.demandMultiplier.toFixed(2)}x`,
    `- **Stress Mode:** ${
      isStressActive
        ? `ACTIVE (Lead +${stressConfig.leadTimeShockDays}d, Demand ${stressConfig.demandShockPercent >= 0 ? '+' : ''}${stressConfig.demandShockPercent}%, Cold-Chain Failure: ${stressConfig.coldChainFailure ? 'YES' : 'NO'}, Isolated: ${stressConfig.isolatedFacilityIds.join(', ') || 'None'})`
        : 'Inactive'
    }`,
    ``,
    `## Executive KPI Snapshot`,
    ``,
    `| Metric | Value |${isStressActive ? ' Stress Delta |' : ''}`,
    `| --- | ---: |${isStressActive ? ' ---: |' : ''}`,
    `| Critical Stockouts | ${pipelineResult.summary.criticalStockoutsCount} |${isStressActive ? ` ${stressDelta.criticalStockoutsDelta >= 0 ? '+' : ''}${stressDelta.criticalStockoutsDelta} |` : ''}`,
    `| Units at Expiry Risk | ${pipelineResult.summary.totalExpiringUnitsAtRisk} |${isStressActive ? ` ${stressDelta.expiryRiskUnitsDelta >= 0 ? '+' : ''}${stressDelta.expiryRiskUnitsDelta} |` : ''}`,
    `| Proposed Transfer Units | ${pipelineResult.summary.totalProposedTransferUnits} |${isStressActive ? ` ${stressDelta.transferProposalsDelta >= 0 ? '+' : ''}${stressDelta.transferProposalsDelta} proposals |` : ''}`,
    `| Approved Transfer Units | ${pipelineResult.summary.totalApprovedTransferUnits} |${isStressActive ? ' — |' : ''}`,
    `| Residual Procurement Gap | ${pipelineResult.summary.totalProcurementGapUnits} |${isStressActive ? ` ${stressDelta.residualProcurementGapDelta >= 0 ? '+' : ''}${stressDelta.residualProcurementGapDelta} |` : ''}`,
    ``,
    `## Redistribution Transfers (Approved & Pending)`,
    ``,
  ];

  if (pipelineResult.transferProposals.length === 0) {
    lines.push(`No inter-facility transfers proposed under current constraints.`);
  } else {
    lines.push(`| ID | Route | Medicine | Batch | Qty | Status |`);
    lines.push(`| --- | --- | --- | --- | ---: | --- |`);
    for (const t of pipelineResult.transferProposals) {
      lines.push(
        `| ${t.id} | ${t.fromFacilityId} -> ${t.toFacilityId} | ${t.medicineId} | ${t.batchId} | ${t.quantity} | ${t.status.toUpperCase()} |`
      );
    }
  }

  lines.push(``, `## Imminent FEFO Expiry Alerts`, ``);
  const atRisk = pipelineResult.expiryProjections.filter(
    (p) => p.excessUnitsAtRisk > 0 || p.isExpired
  );
  if (atRisk.length === 0) {
    lines.push(`No batches with projected expiry waste.`);
  } else {
    lines.push(`| Batch | Facility | Medicine | Expiry | Units at Risk |`);
    lines.push(`| --- | --- | --- | ---: | ---: |`);
    for (const b of atRisk) {
      lines.push(
        `| ${b.batchNumber} | ${b.facilityId} | ${b.medicineId} | ${b.isExpired ? 'EXPIRED' : `${b.expiryDaysFromNow}d`} | ${b.excessUnitsAtRisk} |`
      );
    }
  }

  lines.push(``, `## Residual Procurement Action Table`, ``);
  const orders = pipelineResult.procurementRecommendations.filter(
    (r) => r.recommendedOrderQty > 0
  );
  if (orders.length === 0) {
    lines.push(`All facility-medicine pairs are covered.`);
  } else {
    lines.push(
      `| Facility | Medicine | Approved In | Open POs | Order Qty | Urgency |`
    );
    lines.push(`| --- | --- | ---: | ---: | ---: | --- |`);
    for (const r of orders) {
      lines.push(
        `| ${r.facilityId} | ${r.medicineId} | ${r.confirmedIncomingTransfers} | ${r.existingPurchaseOrders} | ${r.recommendedOrderQty} | ${r.urgency.toUpperCase()} |`
      );
    }
  }

  lines.push(``, `## AI Decision Brief`, ``);
  if (brief) {
    lines.push(
      `**Source:** ${brief.source === 'gemini' ? 'Gemini AI' : 'Deterministic Fallback'}`,
      ``,
      brief.executiveSummary,
      ``,
      `> ${brief.authorizationNotice}`
    );
  } else {
    lines.push(`No AI Decision Brief generated for this session.`);
  }

  return lines.join('\n');
}

export function buildActionQueueCsv(payload: HandoffPayload): string {
  const header = [
    'ActionType',
    'ID',
    'FacilityFrom',
    'FacilityTo',
    'MedicineID',
    'Quantity',
    'StatusOrUrgency',
  ].join(',');

  const rows: string[] = [header];

  for (const t of payload.pipelineResult.transferProposals) {
    rows.push(
      [
        'TRANSFER',
        t.id,
        t.fromFacilityId,
        t.toFacilityId,
        t.medicineId,
        t.quantity,
        t.status,
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }

  for (const r of payload.pipelineResult.procurementRecommendations) {
    if (r.recommendedOrderQty <= 0) {
      continue;
    }
    rows.push(
      [
        'PROCUREMENT',
        `PO-REC-${r.facilityId}-${r.medicineId}`,
        'SUPPLIER',
        r.facilityId,
        r.medicineId,
        r.recommendedOrderQty,
        r.urgency,
      ]
        .map(escapeCsvField)
        .join(',')
    );
  }

  return rows.join('\r\n');
}

export function buildAuditSnapshotJson(payload: HandoffPayload): string {
  return JSON.stringify(
    {
      generatedAt: payload.generatedAt,
      scenarioName: payload.scenarioName,
      isStressActive: payload.isStressActive,
      stressConfig: payload.stressConfig,
      stressDelta: payload.stressDelta,
      state: payload.state,
      pipelineResult: payload.pipelineResult,
      brief: payload.brief,
    },
    null,
    2
  );
}
