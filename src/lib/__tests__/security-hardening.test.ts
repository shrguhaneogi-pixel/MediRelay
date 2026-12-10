import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import { runContinuityPipeline } from '@/engine';
import { validateWebhookUrl } from '@/lib/alerts';
import { getSessionUser } from '@/lib/auth';
import {
  buildActionQueueCsv,
  type HandoffPayload,
} from '@/lib/handoff-export';
import {
  MAX_INGESTION_BYTES,
  MAX_INGESTION_ROWS,
  parseFacilityCsv,
  parseFacilityJson,
} from '@/lib/ingestion';
import { computeStressDelta, DEFAULT_STRESS_CONFIG } from '@/lib/stress-test';

describe('Phase 5 security hardening', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('neutralizes CSV formula injection prefixes (=, +, -, @, \\t, \\r) in buildActionQueueCsv', () => {
    const baseResult = runContinuityPipeline(CHALLENGE_BASELINE_STATE);
    const maliciousResult = {
      ...baseResult,
      transferProposals: [
        {
          id: '=CMD|"/C calc"!A0',
          medicineId: '+SUM(1,1)',
          batchId: 'BAT-1',
          fromFacilityId: '-2+3',
          toFacilityId: '@SUM(A1:A2)',
          quantity: 25,
          transitDays: 2,
          remainingShelfLifeOnArrivalDays: 10,
          donorSafetyStockFloor: 10,
          donorRemainingAfterTransfer: 50,
          expiryUnitsSaved: 5,
          priorityScore: 90,
          status: 'approved' as const,
          requiresColdChain: false,
          rationaleFacts: [],
        },
      ],
      procurementRecommendations: [
        {
          facilityId: '\tFAC-A',
          medicineId: '\rMED-X',
          targetStockForLeadTime: 100,
          safetyStockUnits: 20,
          usableCurrentStock: 10,
          confirmedIncomingTransfers: 0,
          existingPurchaseOrders: 0,
          recommendedOrderQty: 90,
          urgency: 'critical' as const,
          effectiveLeadTimeDays: 5,
        },
      ],
    };

    const payload: HandoffPayload = {
      generatedAt: '2026-12-10T00:00:00.000Z',
      scenarioName: 'Security Test',
      state: CHALLENGE_BASELINE_STATE,
      stressConfig: DEFAULT_STRESS_CONFIG,
      isStressActive: false,
      stressDelta: computeStressDelta(baseResult, baseResult),
      pipelineResult: maliciousResult,
      brief: null,
    };

    const csv = buildActionQueueCsv(payload);
    expect(csv).toContain(`"'=CMD|""/C calc""!A0"`);
    expect(csv).toContain(`"'+SUM(1,1)"`);
    expect(csv).toContain(`'-2+3`);
    expect(csv).toContain(`'@SUM(A1:A2)`);
    expect(csv).toContain(`'\tFAC-A`);
    expect(csv).toContain(`"'\rMED-X"`);
  });

  it('enforces max payload size (2 MB) and max row count (500 rows) in ingestion', () => {
    const oversized = 'a'.repeat(MAX_INGESTION_BYTES + 1);
    const oversizedCsv = parseFacilityCsv(oversized);
    expect(oversizedCsv.ok).toBe(false);
    if (!oversizedCsv.ok) {
      expect(oversizedCsv.errors[0]?.message).toContain('2 MB');
    }

    const oversizedJson = parseFacilityJson(oversized);
    expect(oversizedJson.ok).toBe(false);
    if (!oversizedJson.ok) {
      expect(oversizedJson.errors[0]?.message).toContain('2 MB');
    }

    const header =
      'facilityId,name,currentStock,dailyDemand,leadTimeDays,expiryDays,coldChainRequired';
    const manyCsvRows = Array.from(
      { length: MAX_INGESTION_ROWS + 1 },
      (_, idx) => `FAC-${idx},Clinic ${idx},100,10,5,30,false`
    );
    const tooManyCsv = parseFacilityCsv([header, ...manyCsvRows].join('\n'));
    expect(tooManyCsv.ok).toBe(false);
    if (!tooManyCsv.ok) {
      expect(tooManyCsv.errors[0]?.message).toContain('500');
    }

    const manyJsonRows = Array.from(
      { length: MAX_INGESTION_ROWS + 1 },
      (_, idx) => ({
        facilityId: `FAC-${idx}`,
        name: `Clinic ${idx}`,
        currentStock: 100,
        dailyDemand: 10,
        leadTimeDays: 5,
        expiryDays: 30,
        coldChainRequired: false,
      })
    );
    const tooManyJson = parseFacilityJson(JSON.stringify(manyJsonRows));
    expect(tooManyJson.ok).toBe(false);
    if (!tooManyJson.ok) {
      expect(tooManyJson.errors[0]?.message).toContain('500');
    }
  });

  it('rejects non-HTTPS in production and SSRF private/loopback/link-local webhook URLs', () => {
    expect(
      validateWebhookUrl('http://hooks.example.com/alert', { isProduction: true })
        .valid
    ).toBe(false);
    expect(
      validateWebhookUrl('https://localhost/alert', { isProduction: true }).valid
    ).toBe(false);
    expect(
      validateWebhookUrl('https://127.0.0.1/alert', { isProduction: true }).valid
    ).toBe(false);
    expect(
      validateWebhookUrl('https://169.254.169.254/latest/meta-data', {
        isProduction: true,
      }).valid
    ).toBe(false);
    expect(
      validateWebhookUrl('https://10.0.0.5/alert', { isProduction: true }).valid
    ).toBe(false);
    expect(
      validateWebhookUrl('https://192.168.1.10/alert', { isProduction: true })
        .valid
    ).toBe(false);

    const safe = validateWebhookUrl('https://hooks.example.com/medirelay', {
      isProduction: true,
    });
    expect(safe.valid).toBe(true);
  });

  it('fails closed in production even when DEV_MOCK_ROLE and x-dev-role are provided', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DEV_MOCK_ROLE', 'ops_lead');
    vi.stubEnv('AUTH_SECRET', 'super-secret-token');

    const bypassedUser = await getSessionUser(
      new Request('https://medirelay.example/api/audit', {
        headers: { 'x-dev-role': 'ops_lead' },
      })
    );
    expect(bypassedUser).toBeNull();

    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('VERCEL_ENV', 'production');

    const vercelBypassedUser = await getSessionUser(
      new Request('https://medirelay.example/api/audit', {
        headers: { 'x-dev-role': 'ops_lead' },
      })
    );
    expect(vercelBypassedUser).toBeNull();

    const authorizedUser = await getSessionUser(
      new Request('https://medirelay.example/api/audit', {
        headers: { Authorization: 'Bearer super-secret-token' },
      })
    );
    expect(authorizedUser?.role).toBe('ops_lead');
  });
});
