import { describe, expect, it } from 'vitest';
import { CHALLENGE_BASELINE_STATE } from '@/data/scenarios';
import { runContinuityPipeline } from '@/engine';
import {
  buildActionQueueCsv,
  buildAuditSnapshotJson,
  buildHandoffMarkdown,
  type HandoffPayload,
} from '@/lib/handoff-export';
import { computeStressDelta, DEFAULT_STRESS_CONFIG } from '@/lib/stress-test';

function makePayload(): HandoffPayload {
  const pipelineResult = runContinuityPipeline(CHALLENGE_BASELINE_STATE);
  return {
    generatedAt: '2026-12-09T12:00:00.000Z',
    scenarioName: 'Baseline Network, "Shift 1"',
    state: CHALLENGE_BASELINE_STATE,
    stressConfig: DEFAULT_STRESS_CONFIG,
    isStressActive: false,
    stressDelta: computeStressDelta(pipelineResult, pipelineResult),
    pipelineResult,
    brief: null,
  };
}

describe('handoff-export', () => {
  it('generates complete Markdown shift handoff report', () => {
    const md = buildHandoffMarkdown(makePayload());
    expect(md).toContain('# MediRelay AI — Clinical Shift Handoff Report');
    expect(md).toContain('## Executive KPI Snapshot');
    expect(md).toContain('## Redistribution Transfers');
    expect(md).toContain('## Imminent FEFO Expiry Alerts');
    expect(md).toContain('## Residual Procurement Action Table');
    expect(md).toContain('## AI Decision Brief');
  });

  it('generates valid CSV action queue with RFC-4180 CRLF line endings', () => {
    const csv = buildActionQueueCsv(makePayload());
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe(
      'ActionType,ID,FacilityFrom,FacilityTo,MedicineID,Quantity,StatusOrUrgency'
    );
    expect(lines.length).toBeGreaterThan(1);
  });

  it('generates parseable JSON audit snapshot', () => {
    const jsonStr = buildAuditSnapshotJson(makePayload());
    const parsed = JSON.parse(jsonStr) as { scenarioName: string };
    expect(parsed.scenarioName).toBe('Baseline Network, "Shift 1"');
  });
});
