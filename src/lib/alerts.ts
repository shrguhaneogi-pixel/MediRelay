import { recordAuditEvent } from '@/lib/audit';
import { logger } from '@/lib/logger';
import type { PipelineResult } from '@/types/supply-chain';

export type ClinicalAlertType = 'COLD_CHAIN_FAILURE' | 'SUB_24H_RUNWAY';

export interface ClinicalAlert {
  type: ClinicalAlertType;
  severity: 'critical';
  facilityId: string;
  medicineId?: string;
  hoursOfStock?: number;
  message: string;
}

export interface ThresholdCheckOptions {
  coldChainFailure?: boolean;
}

export function checkClinicalThresholds(
  result: PipelineResult,
  options: ThresholdCheckOptions = {}
): ClinicalAlert[] {
  const alerts: ClinicalAlert[] = [];

  if (options.coldChainFailure) {
    alerts.push({
      type: 'COLD_CHAIN_FAILURE',
      severity: 'critical',
      facilityId: 'NETWORK',
      message:
        'Active cold-chain excursion detected: refrigerated biologics shelf-life compressed and inter-facility cold routes disabled.',
    });
  }

  for (const forecast of result.forecasts) {
    if (forecast.daysOfStock !== null && forecast.daysOfStock < 1) {
      const hours = Number((forecast.daysOfStock * 24).toFixed(1));
      alerts.push({
        type: 'SUB_24H_RUNWAY',
        severity: 'critical',
        facilityId: forecast.facilityId,
        medicineId: forecast.medicineId,
        hoursOfStock: hours,
        message: `${forecast.facilityId} has ${hours}h of ${forecast.medicineId} runway (< 24h threshold).`,
      });
    }
  }

  return alerts;
}

export interface AlertDispatchResult {
  dispatched: boolean;
  dryRun: boolean;
  alertCount: number;
}

export type WebhookValidationResult =
  | { valid: true; url: URL }
  | { valid: false; reason: string };

function isPrivateOrReservedIpv4(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length !== 4) {
    return false;
  }
  const octets = parts.map((p) => Number(p));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = octets as [number, number, number, number];
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & metadata
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 0) return true; // 0.0.0.0/8
  return false;
}

function isBlockedHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal') ||
    normalized === '::1' ||
    normalized.startsWith('fe80:') ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd')
  ) {
    return true;
  }
  return isPrivateOrReservedIpv4(normalized);
}

export function validateWebhookUrl(
  rawUrl: string,
  options?: { isProduction?: boolean }
): WebhookValidationResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Invalid webhook URL format' };
  }

  const isProduction =
    options?.isProduction ??
    (process.env.NODE_ENV === 'production' ||
      process.env.VERCEL_ENV === 'production');

  if (isProduction) {
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        reason: 'Webhook URL must use https: in production',
      };
    }
  } else if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      reason: 'Webhook URL must use http: or https:',
    };
  }

  if (isBlockedHostname(parsed.hostname)) {
    return {
      valid: false,
      reason: `Webhook hostname "${parsed.hostname}" is in a blocked loopback, link-local, or private range`,
    };
  }

  return { valid: true, url: parsed };
}

export async function dispatchAlertWebhook(
  alerts: ClinicalAlert[],
  actorId = 'system'
): Promise<AlertDispatchResult> {
  if (alerts.length === 0) {
    return {
      dispatched: false,
      dryRun: true,
      alertCount: 0,
    };
  }

  const webhookUrl = process.env.ALERT_WEBHOOK_URL;
  const payload = {
    service: 'medirelay-ai',
    timestamp: new Date().toISOString(),
    alertCount: alerts.length,
    alerts,
  };

  let dryRun = true;

  if (webhookUrl && webhookUrl.trim().length > 0) {
    const validation = validateWebhookUrl(webhookUrl);
    if (!validation.valid) {
      logger.warn('Rejected unsafe alert webhook URL', {
        route: 'alerts',
        status: 400,
        meta: { reason: validation.reason, alertCount: alerts.length },
      });
    } else {
      try {
        const response = await fetch(validation.url.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!response.ok) {
          logger.warn('Alert webhook returned non-OK status', {
            route: 'alerts',
            status: response.status,
            meta: { alertCount: alerts.length },
          });
        } else {
          dryRun = false;
        }
      } catch (err) {
        logger.error('Alert webhook dispatch failed', {
          route: 'alerts',
          status: 500,
          meta: {
            error: err instanceof Error ? err.message : 'Unknown error',
            alertCount: alerts.length,
          },
        });
      }
    }
  } else {
    logger.info('Alert webhook dry-run (ALERT_WEBHOOK_URL unset)', {
      route: 'alerts',
      status: 200,
      meta: { alertCount: alerts.length, alerts },
    });
  }

  await recordAuditEvent(actorId, 'ALERT_TRIGGERED', 'clinical-thresholds', {
    alertCount: alerts.length,
    dryRun,
    types: alerts.map((a) => a.type),
  });

  return {
    dispatched: true,
    dryRun,
    alertCount: alerts.length,
  };
}
