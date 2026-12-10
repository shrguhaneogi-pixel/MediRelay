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
