'use client';

import { useMemo, useRef } from 'react';
import { ArrowRight, Building2, Snowflake } from 'lucide-react';
import { useSimulation } from '@/context/simulation-context';
import { useFacilityFilter } from '@/context/facility-filter-context';
import {
  CLINICAL_DURATION,
  CLINICAL_EASE,
  gsap,
  useGSAP,
  withMotionPreference,
} from '@/lib/gsap-setup';
import { cn } from '@/lib/utils';
import type { RiskLevel } from '@/types/supply-chain';

const SVG_WIDTH = 640;
const SVG_HEIGHT = 270;
const PAD_X = 90;
const PAD_Y = 56;

const RISK_COLOR: Record<RiskLevel, string> = {
  critical: '#F0646F',
  warning: '#E5A93C',
  healthy: '#2DD4BF',
};

function mapCoordX(x: number): number {
  return PAD_X + (Math.min(100, Math.max(0, x)) / 100) * (SVG_WIDTH - PAD_X * 2);
}

function mapCoordY(y: number): number {
  return PAD_Y + (Math.min(100, Math.max(0, y)) / 100) * (SVG_HEIGHT - PAD_Y * 2);
}

export function NetworkContinuityGraph(): React.ReactElement {
  const { state, pipelineResult, rejectedTransferIds } = useSimulation();
  const { selectedFacilityId, setSelectedFacilityId } = useFacilityFilter();
  const svgRef = useRef<SVGSVGElement>(null);
  const hasMountedFilterRef = useRef<boolean>(false);

  const facilityTelemetry = useMemo(() => {
    return state.facilities.map((facility, idx) => {
      const forecasts = pipelineResult.forecasts.filter(
        (f) => f.facilityId === facility.id
      );

      let worstRisk: RiskLevel = 'healthy';
      let minDays: number | null = null;
      let totalUsable = 0;

      for (const f of forecasts) {
        totalUsable += f.usableStock;
        if (f.riskLevel === 'critical') {
          worstRisk = 'critical';
        } else if (f.riskLevel === 'warning' && worstRisk !== 'critical') {
          worstRisk = 'warning';
        }
        if (f.daysOfStock !== null) {
          minDays = minDays === null ? f.daysOfStock : Math.min(minDays, f.daysOfStock);
        }
      }

      const fallbackX =
        state.facilities.length > 1
          ? 18 + (idx / (state.facilities.length - 1)) * 64
          : 50;
      const fallbackY = idx % 2 === 0 ? 34 : 68;

      const x = mapCoordX(facility.coordinates?.x ?? fallbackX);
      const y = mapCoordY(facility.coordinates?.y ?? fallbackY);

      return {
        facility,
        x,
        y,
        worstRisk,
        minDays,
        totalUsable,
        criticalCount: forecasts.filter((f) => f.riskLevel === 'critical').length,
      };
    });
  }, [pipelineResult.forecasts, state.facilities]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, (typeof facilityTelemetry)[number]>();
    for (const item of facilityTelemetry) {
      map.set(item.facility.id, item);
    }
    return map;
  }, [facilityTelemetry]);

  const activeProposalEdges = useMemo(() => {
    return pipelineResult.transferProposals
      .filter((p) => !rejectedTransferIds.includes(p.id))
      .map((p, index) => {
        const from = nodeMap.get(p.fromFacilityId);
        const to = nodeMap.get(p.toFacilityId);
        if (!from || !to) {
          return null;
        }
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        const offset = (index % 2 === 0 ? 1 : -1) * (18 + (index % 3) * 10);
        const cx = (from.x + to.x) / 2 + nx * offset;
        const cy = (from.y + to.y) / 2 + ny * offset;
        const labelX = 0.25 * from.x + 0.5 * cx + 0.25 * to.x;
        const labelY = 0.25 * from.y + 0.5 * cy + 0.25 * to.y;

        const color =
          p.status === 'approved'
            ? '#2DD4BF'
            : p.expiryUnitsSaved > 0
              ? '#E5A93C'
              : '#5EA6EC';

        return {
          proposal: p,
          pathD: `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`,
          labelX,
          labelY,
          color,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [nodeMap, pipelineResult.transferProposals, rejectedTransferIds]);

  const focusedNode =
    (selectedFacilityId !== 'all'
      ? facilityTelemetry.find((n) => n.facility.id === selectedFacilityId)
      : null) ??
    facilityTelemetry.find((n) => n.worstRisk === 'critical') ??
    facilityTelemetry[0] ??
    null;

  useGSAP(
    () => {
      const mm = withMotionPreference(() => {
        const svg = svgRef.current;
        if (!svg) {
          return;
        }
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: svg,
            start: 'top 88%',
            once: true,
          },
        });
        tl.from('[data-network-node]', {
          scale: 0.85,
          opacity: 0,
          transformOrigin: 'center center',
          duration: CLINICAL_DURATION.base,
          stagger: { amount: 0.1, from: 'start' },
          ease: CLINICAL_EASE,
          clearProps: 'transform,opacity',
        })
          .from(
            '[data-network-edge] path',
            {
              drawSVG: '0%',
              duration: CLINICAL_DURATION.base,
              stagger: { amount: 0.1, from: 'start' },
              ease: CLINICAL_EASE,
              onComplete: () => {
                for (const p of svg.querySelectorAll<SVGPathElement>(
                  '[data-network-edge] path'
                )) {
                  p.style.removeProperty('stroke-dasharray');
                  p.style.removeProperty('stroke-dashoffset');
                }
              },
            },
            0.05
          )
          .from(
            '[data-network-edge] rect, [data-network-edge] text',
            {
              opacity: 0,
              duration: CLINICAL_DURATION.fast,
              stagger: { amount: 0.08, from: 'start' },
              ease: CLINICAL_EASE,
              clearProps: 'opacity',
            },
            0.15
          );
      });
      return () => mm.revert();
    },
    { scope: svgRef }
  );

  useGSAP(
    () => {
      if (!hasMountedFilterRef.current) {
        hasMountedFilterRef.current = true;
        return;
      }
      const mm = withMotionPreference(() => {
        const svg = svgRef.current;
        if (!svg) {
          return;
        }
        const edges = svg.querySelectorAll<SVGGElement>('[data-network-edge]');
        const nodes = svg.querySelectorAll<SVGGElement>('[data-network-node]');

        if (selectedFacilityId === 'all') {
          gsap.to(edges, {
            opacity: 1,
            duration: CLINICAL_DURATION.fast,
            ease: CLINICAL_EASE,
          });
          gsap.to(nodes, {
            opacity: 1,
            scale: 1,
            transformOrigin: 'center center',
            duration: CLINICAL_DURATION.fast,
            ease: CLINICAL_EASE,
          });
          return;
        }

        for (const edge of edges) {
          const connected =
            edge.dataset.from === selectedFacilityId ||
            edge.dataset.to === selectedFacilityId;
          gsap.to(edge, {
            opacity: connected ? 1 : 0.25,
            duration: CLINICAL_DURATION.fast,
            ease: CLINICAL_EASE,
          });
        }

        for (const node of nodes) {
          const isSelected = node.dataset.networkNode === selectedFacilityId;
          gsap.to(node, {
            opacity: isSelected ? 1 : 0.72,
            scale: isSelected ? 1.06 : 1,
            transformOrigin: 'center center',
            duration: CLINICAL_DURATION.fast,
            ease: CLINICAL_EASE,
          });
        }
      });
      return () => mm.revert();
    },
    { dependencies: [selectedFacilityId, activeProposalEdges], scope: svgRef }
  );

  return (
    <section
      aria-label="Network Continuity Topology"
      className="rounded-[10px] border border-border bg-surface p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-sm font-semibold tracking-tight text-foreground">
            Network Continuity Topology
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Interactive facility nodes and FEFO transfer corridors. Select a node to scope all tables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-clinical" />
            Healthy / Approved
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-warning" />
            Warning / FEFO Priority
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-critical" />
            Critical Risk
          </span>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-[10px] border border-border bg-background/80">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          role="img"
          aria-label="Regional facility continuity topology graph"
          className="h-64 w-full select-none"
        >
          <defs>
            <pattern
              id="topology-grid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r="0.9" fill="#1F2733" />
            </pattern>
            <marker
              id="arrow-healthy"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#2DD4BF" />
            </marker>
            <marker
              id="arrow-warning"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#E5A93C" />
            </marker>
            <marker
              id="arrow-info"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#5EA6EC" />
            </marker>
          </defs>

          <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="url(#topology-grid)" />

          {/* Baseline physical transit corridors */}
          {state.transitRoutes.map((route) => {
            const from = nodeMap.get(route.fromFacilityId);
            const to = nodeMap.get(route.toFacilityId);
            if (!from || !to) {
              return null;
            }
            return (
              <line
                key={`${route.fromFacilityId}-${route.toFacilityId}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="#1F2733"
                strokeWidth={1.25}
                strokeDasharray={route.coldChainSupported ? undefined : '4 4'}
              />
            );
          })}

          {/* Active FEFO Transfer Proposal arcs */}
          {activeProposalEdges.map((edge) => {
            const markerId =
              edge.proposal.status === 'approved'
                ? 'url(#arrow-healthy)'
                : edge.proposal.expiryUnitsSaved > 0
                  ? 'url(#arrow-warning)'
                  : 'url(#arrow-info)';

            return (
              <g
                key={edge.proposal.id}
                data-network-edge={edge.proposal.id}
                data-from={edge.proposal.fromFacilityId}
                data-to={edge.proposal.toFacilityId}
              >
                <path
                  d={edge.pathD}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={edge.proposal.status === 'approved' ? 2.2 : 1.6}
                  strokeDasharray={
                    edge.proposal.status === 'approved' ? undefined : '5 4'
                  }
                  markerEnd={markerId}
                  opacity={0.9}
                />
                <rect
                  x={edge.labelX - 22}
                  y={edge.labelY - 9}
                  width={44}
                  height={18}
                  rx={5}
                  fill="#12161D"
                  stroke={edge.color}
                  strokeWidth={0.9}
                />
                <text
                  x={edge.labelX}
                  y={edge.labelY + 3.5}
                  textAnchor="middle"
                  fill={edge.color}
                  fontSize="10"
                  fontFamily="var(--font-ibm-plex-mono)"
                  fontWeight={600}
                >
                  +{edge.proposal.quantity}u
                </text>
              </g>
            );
          })}

          {/* Facility Nodes */}
          {facilityTelemetry.map((node) => {
            const isSelected = selectedFacilityId === node.facility.id;
            const ringColor = RISK_COLOR[node.worstRisk];

            return (
              <g
                key={node.facility.id}
                data-network-node={node.facility.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`Filter by ${node.facility.code}: ${node.totalUsable} units, min runway ${node.minDays !== null ? `${node.minDays} days` : 'infinite'}`}
                onClick={() =>
                  setSelectedFacilityId(isSelected ? 'all' : node.facility.id)
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedFacilityId(isSelected ? 'all' : node.facility.id);
                  }
                }}
                className="cursor-pointer outline-none"
              >
                {isSelected ? (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={32}
                    fill="none"
                    stroke="#5EA6EC"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                  />
                ) : null}

                <circle
                  cx={node.x}
                  cy={node.y}
                  r={24}
                  fill="#12161D"
                  stroke={ringColor}
                  strokeWidth={isSelected ? 2.5 : 1.8}
                />

                <text
                  x={node.x}
                  y={node.y - 2}
                  textAnchor="middle"
                  fill="#E8EEF5"
                  fontSize="11"
                  fontFamily="var(--font-ibm-plex-mono)"
                  fontWeight={600}
                >
                  {node.facility.code}
                </text>
                <text
                  x={node.x}
                  y={node.y + 11}
                  textAnchor="middle"
                  fill={ringColor}
                  fontSize="9.5"
                  fontFamily="var(--font-ibm-plex-mono)"
                >
                  {node.minDays !== null ? `${node.minDays}d` : '∞'}
                </text>

                <text
                  x={node.x}
                  y={node.y + 39}
                  textAnchor="middle"
                  fill="#A3B1C2"
                  fontSize="10"
                  fontFamily="var(--font-ibm-plex-mono)"
                >
                  {node.totalUsable} u
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {focusedNode ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-border bg-surface-elevated/60 px-3.5 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <Building2 className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
            <span className="metric-value font-semibold text-foreground">
              {focusedNode.facility.code}
            </span>
            <span className="text-secondary-foreground">
              {focusedNode.facility.name}
            </span>
            {focusedNode.facility.coldChainCapable ? (
              <span className="inline-flex items-center gap-1 rounded border border-signal/30 bg-signal/10 px-1.5 py-0.5 font-mono text-[10px] text-signal">
                <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
                Cold-Chain Capable
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span className="text-secondary-foreground">
              Total Usable: <strong className="text-foreground">{focusedNode.totalUsable} u</strong>
            </span>
            <span className="text-secondary-foreground">
              Min Runway:{' '}
              <strong
                className={cn(
                  focusedNode.worstRisk === 'critical'
                    ? 'text-critical'
                    : focusedNode.worstRisk === 'warning'
                      ? 'text-warning'
                      : 'text-clinical'
                )}
              >
                {focusedNode.minDays !== null ? `${focusedNode.minDays}d` : '∞'}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
              {activeProposalEdges.length} active corridor(s)
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
