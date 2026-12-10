import { describe, expect, it } from 'vitest';
import {
  checkClinicalThresholds,
  dispatchAlertWebhook,
} from '@/lib/alerts';
import { getAuditEvents } from '@/lib/audit';
import type { PipelineResult } from '@/types/supply-chain';

function makePipelineResult(daysOfStock: number | null): PipelineResult {
  return {
    forecasts: [
      {
        facilityId: 'FAC-A',
        medicineId: 'MED-X',
        usableStock: 10,
        expiredStock: 0,
        weightedDailyDemand: 20,
        daysOfStock,
        effectiveLeadTimeDays: 10,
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
      totalProcurementGapUnits: 100,
    },
  };
}

describe('clinical threshold alerts', () => {
  it('detects sub-24h runway and active cold-chain failure', () => {
    const result = makePipelineResult(0.5);
    const alerts = checkClinicalThresholds(result, { coldChainFailure: true });

    expect(alerts).toHaveLength(2);
    expect(alerts.some((a) => a.type === 'COLD_CHAIN_FAILURE')).toBe(true);
    expect(alerts.some((a) => a.type === 'SUB_24H_RUNWAY' && a.hoursOfStock === 12)).toBe(true);
  });

  it('does not trigger sub-24h alert when runway is >= 1 day', () => {
    const result = makePipelineResult(1.5);
    const alerts = checkClinicalThresholds(result, { coldChainFailure: false });
    expect(alerts).toHaveLength(0);
  });

  it('dispatches dry-run webhook when ALERT_WEBHOOK_URL is unset and records audit log', async () => {
    const originalUrl = process.env.ALERT_WEBHOOK_URL;
    delete process.env.ALERT_WEBHOOK_URL;

    const alerts = checkClinicalThresholds(makePipelineResult(0.25));
    const dispatch = await dispatchAlertWebhook(alerts, 'test-ops');

    expect(dispatch.dispatched).toBe(true);
    expect(dispatch.dryRun).toBe(true);
    expect(dispatch.alertCount).toBe(1);

    const audit = await getAuditEvents(10, 0);
    expect(audit.items.some((item) => item.action === 'ALERT_TRIGGERED')).toBe(true);

    if (originalUrl !== undefined) {
      process.env.ALERT_WEBHOOK_URL = originalUrl;
    }
  });
});
