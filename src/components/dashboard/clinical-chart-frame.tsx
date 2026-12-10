'use client';

import { ResponsiveContainer } from 'recharts';
import { cn } from '@/lib/utils';

export const CLINICAL_CHART_THEME = {
  gridStroke: '#1F2733',
  axisStroke: '#2D3848',
  tickFill: '#7C8B9E',
  labelFill: '#A3B1C2',
  tooltipBg: '#1C232E',
  tooltipBorder: '#2D3848',
  tooltipInk: '#E8EEF5',
  colors: {
    healthy: '#2DD4BF',
    info: '#5EA6EC',
    warning: '#E5A93C',
    critical: '#F0646F',
  },
} as const;

export const CLINICAL_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: CLINICAL_CHART_THEME.tooltipBg,
  border: `1px solid ${CLINICAL_CHART_THEME.tooltipBorder}`,
  borderRadius: '10px',
  color: CLINICAL_CHART_THEME.tooltipInk,
  fontSize: '12px',
  fontFamily: 'var(--font-ibm-plex-mono)',
  boxShadow: '0 18px 44px -12px rgba(0, 0, 0, 0.68)',
};

interface ClinicalChartFrameProps {
  title: string;
  subtitle: string;
  headerRight?: React.ReactNode;
  heightClassName?: string;
  className?: string;
  children: React.ReactElement;
}

export function ClinicalChartFrame({
  title,
  subtitle,
  headerRight,
  heightClassName = 'h-64',
  className,
  children,
}: ClinicalChartFrameProps): React.ReactElement {
  return (
    <section
      className={cn(
        'min-w-0 rounded-[10px] border border-border bg-surface p-5',
        className
      )}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        </div>
        {headerRight ? (
          <div className="flex flex-wrap items-center gap-2">{headerRight}</div>
        ) : null}
      </div>

      <div className={cn('w-full min-w-0', heightClassName)}>
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
