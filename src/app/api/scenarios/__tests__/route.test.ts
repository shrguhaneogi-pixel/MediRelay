import { describe, expect, it } from 'vitest';
import { GET as listScenariosHandler, POST as createScenarioHandler } from '@/app/api/scenarios/route';
import {
  GET as getScenarioHandler,
  PATCH as patchScenarioHandler,
} from '@/app/api/scenarios/[slug]/route';
import { getAuditEvents } from '@/lib/audit';
import { DEFAULT_STRESS_CONFIG } from '@/lib/stress-test';
import type { PipelineResult } from '@/types/supply-chain';

function makePipelineResult(daysOfStock: number): PipelineResult {
  return {
    forecasts: [
      {
        facilityId: 'FAC-A',
        medicineId: 'MED-X',
        usableStock: 10,
        expiredStock: 0,
        weightedDailyDemand: 20,
        daysOfStock,
        effectiveLeadTimeDays: 5,
        riskLevel: 'critical',
        stockoutBeforeReplenishment: true,
      },
    ],
    expiryProjections: [],
    transferProposals: [],
    procurementRecommendations: [],
    summary: {
      criticalStockoutsCount: 1,
      totalExpiringUnitsAtRisk: 0,
      expiringUnitsSavedByProposals: 0,
      totalProposedTransferUnits: 0,
      totalApprovedTransferUnits: 0,
      totalProcurementGapUnits: 50,
    },
  };
}

describe('scenarios API & RBAC', () => {
  it('saves scenario, triggers clinical threshold alert, and enforces private/public share RBAC', async () => {
    const createReq = new Request('http://localhost:3000/api/scenarios', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-dev-role': 'analyst',
      },
      body: JSON.stringify({
        title: 'Critical Cold Chain Snapshot',
        stressConfig: {
          ...DEFAULT_STRESS_CONFIG,
          coldChainFailure: true,
        },
        baselineResult: makePipelineResult(4),
        stressedResult: makePipelineResult(0.5),
      }),
    });

    const createRes = await createScenarioHandler(createReq);
    expect(createRes.status).toBe(201);
    const { scenario } = (await createRes.json()) as {
      scenario: { slug: string; isPublicShare: boolean };
    };
    expect(scenario.slug).toHaveLength(10);
    expect(scenario.isPublicShare).toBe(false);

    // Clinical threshold alert should have been recorded
    const audit = await getAuditEvents(20, 0);
    expect(audit.items.some((e) => e.action === 'ALERT_TRIGGERED')).toBe(true);
    expect(audit.items.some((e) => e.action === 'SCENARIO_SAVED')).toBe(true);

    // Private scenario returns 403 to unauthenticated caller
    const privateGet = await getScenarioHandler(
      new Request(`http://localhost:3000/api/scenarios/${scenario.slug}`, {
        headers: { 'x-dev-role': 'none' },
      }),
      { params: Promise.resolve({ slug: scenario.slug }) }
    );
    expect(privateGet.status).toBe(403);

    // Missing scenario returns 404
    const missingGet = await getScenarioHandler(
      new Request('http://localhost:3000/api/scenarios/does-not-exist'),
      { params: Promise.resolve({ slug: 'does-not-exist' }) }
    );
    expect(missingGet.status).toBe(404);

    // Viewer cannot toggle share
    const viewerPatch = await patchScenarioHandler(
      new Request(`http://localhost:3000/api/scenarios/${scenario.slug}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-dev-role': 'viewer',
        },
        body: JSON.stringify({ isPublicShare: true }),
      }),
      { params: Promise.resolve({ slug: scenario.slug }) }
    );
    expect(viewerPatch.status).toBe(403);

    // Ops lead can enable public share
    const opsPatch = await patchScenarioHandler(
      new Request(`http://localhost:3000/api/scenarios/${scenario.slug}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-dev-role': 'ops_lead',
        },
        body: JSON.stringify({ isPublicShare: true }),
      }),
      { params: Promise.resolve({ slug: scenario.slug }) }
    );
    expect(opsPatch.status).toBe(200);

    // Public scenario is now readable unauthenticated
    const publicGet = await getScenarioHandler(
      new Request(`http://localhost:3000/api/scenarios/${scenario.slug}`, {
        headers: { 'x-dev-role': 'none' },
      }),
      { params: Promise.resolve({ slug: scenario.slug }) }
    );
    expect(publicGet.status).toBe(200);

    const listRes = await listScenariosHandler();
    expect(listRes.status).toBe(200);
  });
});
