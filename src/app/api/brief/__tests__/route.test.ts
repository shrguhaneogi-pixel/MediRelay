import { describe, expect, it } from 'vitest';
import { POST } from '@/app/api/brief/route';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import { runContinuityPipeline } from '@/engine';
import { DecisionBriefSchema } from '@/types/supply-chain';

describe('POST /api/brief', () => {
  it('returns 400 on invalid payload', async () => {
    const request = new Request('http://localhost/api/brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invalid: true }),
    });

    const response = await POST(request);
    expect(response.status).toBe(400);
  });

  it('returns schema-compliant deterministic_fallback brief when API key is absent', async () => {
    const originalKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    const pipeline = runContinuityPipeline(CHALLENGE_BASELINE_STATE);
    const request = new Request('http://localhost/api/brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scenarioName: 'Baseline Network',
        summary: pipeline.summary,
        criticalForecasts: pipeline.forecasts
          .filter((f) => f.riskLevel !== 'healthy')
          .map((f) => ({
            facilityId: f.facilityId,
            medicineId: f.medicineId,
            usableStock: f.usableStock,
            daysOfStock: f.daysOfStock,
            effectiveLeadTimeDays: f.effectiveLeadTimeDays,
            riskLevel: f.riskLevel,
          })),
        topProposals: pipeline.transferProposals.map((t) => ({
          id: t.id,
          medicineId: t.medicineId,
          fromFacilityId: t.fromFacilityId,
          toFacilityId: t.toFacilityId,
          quantity: t.quantity,
          expiryUnitsSaved: t.expiryUnitsSaved,
          status: t.status,
        })),
        procurementGaps: pipeline.procurementRecommendations
          .filter((r) => r.recommendedOrderQty > 0)
          .map((r) => ({
            facilityId: r.facilityId,
            medicineId: r.medicineId,
            recommendedOrderQty: r.recommendedOrderQty,
            confirmedIncomingTransfers: r.confirmedIncomingTransfers,
            urgency: r.urgency,
          })),
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const json = await response.json();
    const parsed = DecisionBriefSchema.safeParse(json);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.source).toBe('deterministic_fallback');
    }

    if (originalKey !== undefined) {
      process.env.GOOGLE_GENERATIVE_AI_API_KEY = originalKey;
    }
  });
});
