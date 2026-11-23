import { useId, useMemo, useState } from 'react';
import { Workflow } from 'lucide-react';
import type {
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  WorkflowNodeRole,
} from '../types/caseStudy';
import { buildFallbackGraphFromStack } from '../services/workflowGenerator';

interface CaseCoverImageProps {
  src?: string;
  alt: string;
  category: string;
  techStack: string[];
  workflowGraph?: WorkflowGraph;
  className?: string;
  compact?: boolean;
}

interface BranchedWorkflowDiagramProps {
  title?: string;
  category: string;
  techStack: string[];
  workflowGraph?: WorkflowGraph;
  interactive?: boolean;
  compact?: boolean;
  className?: string;
}

interface PositionedNode extends WorkflowNode {
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
  defaultTag: string;
}

interface RenderedEdge {
  edge: WorkflowEdge;
  d: string;
  accent: string;
  labelX: number;
  labelY: number;
  pillW: number;
}

const ROLE_STYLES: Record<WorkflowNodeRole, { accent: string; tag: string }> = {
  trigger: { accent: '#4CD7F6', tag: 'TRIGGER' },
  ai: { accent: '#8083FF', tag: 'AI HUB' },
  router: { accent: '#F59E0B', tag: 'SWITCH' },
  action: { accent: '#4EDEA3', tag: 'ACTION' },
  alert: { accent: '#FB7185', tag: 'ALERT' },
};

function wrapLabelLines(text: string, maxChars: number): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return [trimmed];
  const words = trimmed.split(/\s+/);
  if (words.length === 1) {
    return [trimmed.slice(0, maxChars), trimmed.slice(maxChars)];
  }
  let line1 = '';
  let line2 = '';
  for (const word of words) {
    const candidate = line1 ? `${line1} ${word}` : word;
    if (!line2 && candidate.length <= maxChars) {
      line1 = candidate;
    } else {
      line2 = line2 ? `${line2} ${word}` : word;
    }
  }
  if (!line1) return [trimmed];
  return line2 ? [line1, line2] : [line1];
}

function cubicBezierPoint(
  t: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
): { x: number; y: number } {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * x0 + 3 * mt2 * t * x1 + 3 * mt * t2 * x2 + t2 * t * x3,
    y: mt2 * mt * y0 + 3 * mt2 * t * y1 + 3 * mt * t2 * y2 + t2 * t * y3,
  };
}

function layoutDynamicGraph(graph: WorkflowGraph): {
  nodes: PositionedNode[];
  edges: RenderedEdge[];
  viewW: number;
  viewH: number;
} {
  const hasLoop = graph.edges.some((e) => e.isLoop);
  const viewW = 780;
  const viewH = hasLoop ? 336 : 304;
  const padX = 16;
  const padTop = 24;
  const padBottom = hasLoop ? 74 : 26;

  const cols = graph.nodes.map((n) => n.col);
  const rows = graph.nodes.map((n) => n.row);
  const minCol = Math.min(...cols);
  const maxCol = Math.max(...cols);
  const minRow = Math.min(...rows);
  const maxRow = Math.max(...rows);

  const colCount = Math.max(1, maxCol - minCol + 1);
  const rowCount = Math.max(1, maxRow - minRow + 1);

  const usableW = viewW - padX * 2;
  const usableH = viewH - padTop - padBottom;

  const colGap = colCount >= 5 ? 26 : colCount === 4 ? 40 : 58;
  const baseColW = Math.min(168, (usableW - colGap * (colCount - 1)) / colCount);
  const totalGridW = baseColW * colCount + colGap * (colCount - 1);
  const offsetX = padX + (usableW - totalGridW) / 2;

  const rowGap = rowCount >= 4 ? 14 : rowCount === 3 ? 24 : 34;
  const baseRowH = Math.min(60, (usableH - rowGap * (rowCount - 1)) / rowCount);
  const totalGridH = baseRowH * rowCount + rowGap * (rowCount - 1);
  const offsetY = padTop + (usableH - totalGridH) / 2;

  const positioned: PositionedNode[] = graph.nodes.map((node) => {
    const style = ROLE_STYLES[node.role] ?? ROLE_STYLES.action;
    const cIdx = node.col - minCol;
    const rIdx = node.row - minRow;

    const cellX = offsetX + cIdx * (baseColW + colGap);
    const cellY = offsetY + rIdx * (baseRowH + rowGap);

    const isRouter = node.role === 'router';
    const isAi = node.role === 'ai';

    const w = isRouter
      ? Math.min(82, baseColW * 0.72)
      : isAi
        ? Math.min(164, baseColW + 6)
        : baseColW;
    const h = isRouter
      ? Math.min(70, baseRowH + 12)
      : isAi
        ? Math.min(68, baseRowH + 8)
        : Math.max(50, baseRowH);

    const x = cellX + (baseColW - w) / 2;
    const y = cellY + (baseRowH - h) / 2;

    return {
      ...node,
      x,
      y,
      w,
      h,
      accent: style.accent,
      defaultTag: style.tag,
    };
  });

  const nodeMap = new Map<string, PositionedNode>();
  positioned.forEach((n) => nodeMap.set(n.id, n));

  // Track fan-out index per source node so sibling edge pills stagger cleanly
  const outgoingCount = new Map<string, number>();
  graph.edges.forEach((e) => {
    if (!e.isLoop) {
      outgoingCount.set(e.from, (outgoingCount.get(e.from) ?? 0) + 1);
    }
  });
  const outgoingSeen = new Map<string, number>();

  const maxBottomY = Math.max(...positioned.map((n) => n.y + n.h));
  let loopIdx = 0;

  const renderedEdges: RenderedEdge[] = [];

  for (const edge of graph.edges) {
    const from = nodeMap.get(edge.from);
    const to = nodeMap.get(edge.to);
    if (!from || !to) continue;

    const labelText = edge.label ? (edge.isLoop ? `↺ ${edge.label}` : edge.label) : '';
    const pillW = labelText ? labelText.length * 6.4 + 18 : 0;

    if (edge.isLoop) {
      // ALWAYS route feedback/retry loops cleanly underneath the bottom-most nodes
      const x1 = from.x + from.w / 2;
      const y1 = from.y + from.h;
      const x2 = to.x + to.w / 2;
      const y2 = to.y + to.h;
      const corridorY = Math.min(viewH - 18, maxBottomY + 42 + loopIdx * 18);
      loopIdx += 1;

      const d = `M ${x1} ${y1} C ${x1} ${corridorY}, ${x2} ${corridorY}, ${x2} ${y2}`;
      const pt = cubicBezierPoint(0.5, x1, y1, x1, corridorY, x2, corridorY, x2, y2);

      renderedEdges.push({
        edge,
        d,
        accent: '#F59E0B',
        labelX: pt.x,
        labelY: Math.min(viewH - 12, pt.y + 4),
        pillW,
      });
      continue;
    }

    const accent = from.role === 'router' ? to.accent : from.accent;

    if (from.col === to.col) {
      const x = from.x + from.w / 2;
      const goingDown = to.y > from.y;
      const y1 = goingDown ? from.y + from.h : from.y;
      const y2 = goingDown ? to.y : to.y + to.h;
      renderedEdges.push({
        edge,
        d: `M ${x} ${y1} L ${x} ${y2}`,
        accent,
        labelX: x + Math.max(26, pillW / 2 + 8),
        labelY: (y1 + y2) / 2,
        pillW,
      });
      continue;
    }

    const goingRight = to.x >= from.x;
    const x1 = goingRight ? from.x + from.w : from.x;
    const y1 = from.y + from.h / 2;
    const x2 = goingRight ? to.x : to.x + to.w;
    const y2 = to.y + to.h / 2;
    const dx = Math.max(24, Math.abs(x2 - x1) * 0.54) * (goingRight ? 1 : -1);

    const cx1 = x1 + dx;
    const cy1 = y1;
    const cx2 = x2 - dx;
    const cy2 = y2;
    const d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;

    // Stagger t along fan-out branches so sibling pills separate horizontally & vertically
    const totalOut = outgoingCount.get(edge.from) ?? 1;
    const seenIdx = outgoingSeen.get(edge.from) ?? 0;
    outgoingSeen.set(edge.from, seenIdx + 1);

    const t =
      totalOut >= 3
        ? seenIdx === 1
          ? 0.44
          : 0.62
        : totalOut === 2
          ? seenIdx === 0
            ? 0.58
            : 0.58
          : 0.5;

    const pt = cubicBezierPoint(t, x1, y1, cx1, cy1, cx2, cy2, x2, y2);
    const verticalNudge = y2 < y1 ? -10 : y2 > y1 ? 10 : -10;

    renderedEdges.push({
      edge,
      d,
      accent,
      labelX: pt.x,
      labelY: pt.y + verticalNudge,
      pillW,
    });
  }

  // Collision-avoidance pass so edge pills never overlap each other or node boxes
  const placedPills: Array<{ x: number; y: number; w: number; h: number }> = [];
  for (const re of renderedEdges) {
    if (!re.edge.label || re.pillW === 0) continue;
    const pillH = 16;

    // Keep away from any node box
    for (const node of positioned) {
      const overlapX = Math.abs(re.labelX - (node.x + node.w / 2)) < (re.pillW + node.w) / 2 + 4;
      const overlapY = Math.abs(re.labelY - (node.y + node.h / 2)) < (pillH + node.h) / 2 + 3;
      if (overlapX && overlapY) {
        re.labelY = re.labelY < node.y + node.h / 2 ? node.y - 11 : node.y + node.h + 11;
      }
    }

    // Keep away from previously placed edge pills
    for (const prev of placedPills) {
      const overlapX = Math.abs(re.labelX - prev.x) < (re.pillW + prev.w) / 2 + 6;
      const overlapY = Math.abs(re.labelY - prev.y) < pillH + 4;
      if (overlapX && overlapY) {
        re.labelY = prev.y + pillH + 5;
      }
    }

    re.labelX = Math.max(re.pillW / 2 + 6, Math.min(viewW - re.pillW / 2 - 6, re.labelX));
    re.labelY = Math.max(12, Math.min(viewH - 10, re.labelY));
    placedPills.push({ x: re.labelX, y: re.labelY, w: re.pillW, h: pillH });
  }

  return { nodes: positioned, edges: renderedEdges, viewW, viewH };
}

export function BranchedWorkflowDiagram({
  category,
  techStack,
  workflowGraph,
  interactive = false,
  compact = false,
  className = '',
}: BranchedWorkflowDiagramProps) {
  const uid = useId().replace(/:/g, '');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  const resolvedGraph = useMemo<WorkflowGraph>(() => {
    if (workflowGraph && workflowGraph.nodes.length > 0) {
      return workflowGraph;
    }
    return buildFallbackGraphFromStack(techStack, category);
  }, [workflowGraph, techStack, category]);

  const { nodes, edges, viewW, viewH } = useMemo(
    () => layoutDynamicGraph(resolvedGraph),
    [resolvedGraph],
  );

  const nodeMap = useMemo(() => {
    const map = new Map<string, PositionedNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  const activeNode = useMemo(() => {
    const id = hoveredId ?? pinnedId;
    return id ? nodeMap.get(id) ?? null : null;
  }, [hoveredId, pinnedId, nodeMap]);

  const telemetryText = resolvedGraph.telemetryLabel || 'Avg latency: 180ms';

  if (compact) {
    return (
      <div
        className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#181D2B] via-[#0F131C] to-[#0A0E17] p-2.5 ${className}`}
      >
        <div className="bg-obsidian-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative z-10 flex items-center justify-between font-mono text-[9px] text-[#4CD7F6]">
          <span className="flex items-center gap-1">
            <Workflow className="h-3 w-3" />
            {nodes.length} NODES
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#4EDEA3]" />
        </div>
        <div className="relative z-10 truncate font-mono text-[9px] text-[#C7C4D7]">
          {telemetryText}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#141A29] via-[#0F131C] to-[#0A0E17] ${
        interactive ? 'rounded-2xl border border-[#C0C1FF]/18 p-4 sm:p-5' : 'p-2.5'
      } ${className}`}
    >
      <div className="bg-obsidian-grid pointer-events-none absolute inset-0 opacity-60" />

      {/* Interactive Modal Header */}
      {interactive && (
        <div className="relative z-10 mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#4CD7F6]/25 bg-[#4CD7F6]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#4CD7F6]">
              <Workflow className="h-3 w-3" />
              INTERACTIVE ARCHITECTURE DAG
            </span>
            <span className="hidden font-mono text-[10px] text-[#908FA0] sm:inline">
              Hover or click any node to inspect latency &amp; step specs
            </span>
          </div>
          <span className="font-mono text-[10px] text-[#4EDEA3]">
            ● {nodes.length} nodes · {edges.length} edges · {telemetryText}
          </span>
        </div>
      )}

      {/* Dynamic JSON-Driven SVG Canvas */}
      <div className="relative z-10 flex flex-1 items-center justify-center overflow-hidden">
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="h-full w-full"
          role="img"
          aria-label={`Dynamic workflow architecture with ${nodes.length} nodes for ${category}`}
        >
          <defs>
            <linearGradient id={`ai-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4CD7F6" />
              <stop offset="50%" stopColor="#8083FF" />
              <stop offset="100%" stopColor="#4EDEA3" />
            </linearGradient>
            <filter id={`ai-glow-${uid}`} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="4.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* 1. Render Edges (Curves First) */}
          {edges.map((re, idx) => {
            const isLoop = Boolean(re.edge.isLoop);
            return (
              <g key={`curve-${re.edge.from}-${re.edge.to}-${idx}`}>
                <path
                  d={re.d}
                  fill="none"
                  stroke={re.accent}
                  strokeOpacity={isLoop ? 0.3 : 0.24}
                  strokeWidth={isLoop ? 1.8 : 2.1}
                  strokeDasharray={isLoop ? '4 4' : undefined}
                />
                <path
                  d={re.d}
                  fill="none"
                  stroke={re.accent}
                  strokeWidth={isLoop ? 1.8 : 2.1}
                  strokeLinecap="round"
                  className={isLoop ? 'animate-dag-flow-slow' : 'animate-dag-flow'}
                />
              </g>
            );
          })}

          {/* 2. Render Nodes */}
          {nodes.map((node) => {
            const isActive = activeNode?.id === node.id;
            const tag = (node.sublabel || node.defaultTag).toUpperCase();

            if (node.role === 'router') {
              const cx = node.x + node.w / 2;
              const cy = node.y + node.h / 2;
              const rx = node.w / 2;
              const ry = node.h / 2;
              const points = `${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`;
              const lines = wrapLabelLines(node.label, 11);

              return (
                <g
                  key={node.id}
                  className={interactive ? 'cursor-pointer' : undefined}
                  onMouseEnter={() => interactive && setHoveredId(node.id)}
                  onMouseLeave={() => interactive && setHoveredId(null)}
                  onClick={() =>
                    interactive && setPinnedId((prev) => (prev === node.id ? null : node.id))
                  }
                >
                  <polygon
                    points={points}
                    fill="#1D1A16"
                    stroke={isActive ? '#FDE68A' : '#F59E0B'}
                    strokeWidth={isActive ? 2.4 : 1.7}
                  />
                  <text
                    x={cx}
                    y={cy - 10}
                    textAnchor="middle"
                    fill="#F59E0B"
                    fontSize={8}
                    fontWeight={700}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tag}
                  </text>
                  {lines.map((line, i) => (
                    <text
                      key={i}
                      x={cx}
                      y={cy + 4 + i * 11.5}
                      textAnchor="middle"
                      fill="#FEF3C7"
                      fontSize={10}
                      fontWeight={700}
                      fontFamily="Inter, sans-serif"
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            }

            const isAi = node.role === 'ai';
            const isAlert = node.role === 'alert';
            const maxChars = Math.max(12, Math.floor((node.w - 14) / 6.5));
            const lines = wrapLabelLines(node.label, maxChars);

            return (
              <g
                key={node.id}
                className={interactive ? 'cursor-pointer' : undefined}
                onMouseEnter={() => interactive && setHoveredId(node.id)}
                onMouseLeave={() => interactive && setHoveredId(null)}
                onClick={() =>
                  interactive && setPinnedId((prev) => (prev === node.id ? null : node.id))
                }
              >
                {isAi && (
                  <rect
                    x={node.x - 2.5}
                    y={node.y - 2.5}
                    width={node.w + 5}
                    height={node.h + 5}
                    rx={14}
                    fill="none"
                    stroke={`url(#ai-grad-${uid})`}
                    strokeOpacity={isActive ? 0.7 : 0.36}
                    strokeWidth={3.5}
                    filter={`url(#ai-glow-${uid})`}
                  />
                )}

                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx={isAi ? 12 : 10}
                  fill={isAi ? '#1A2033' : isAlert ? '#1D151C' : '#131826'}
                  stroke={
                    isAi
                      ? `url(#ai-grad-${uid})`
                      : isActive
                        ? node.accent
                        : `${node.accent}66`
                  }
                  strokeWidth={isAi ? 2 : isActive ? 2.2 : 1.3}
                />

                <text
                  x={node.x + node.w / 2}
                  y={node.y + (isAi ? 18 : 15)}
                  textAnchor="middle"
                  fill={node.accent}
                  fontSize={isAi ? 9 : 8}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tag}
                </text>

                <text
                  x={node.x + node.w / 2}
                  y={
                    lines.length === 1
                      ? node.y + (isAi ? 44 : node.h / 2 + 9)
                      : node.y + (isAi ? 36 : node.h / 2 + 3)
                  }
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize={isAi ? 12 : 10.8}
                  fontWeight={isAi ? 700 : 600}
                  fontFamily={isAi ? 'Plus Jakarta Sans, Inter, sans-serif' : 'Inter, sans-serif'}
                >
                  {lines.map((line, i) => (
                    <tspan key={i} x={node.x + node.w / 2} dy={i === 0 ? 0 : 13}>
                      {line}
                    </tspan>
                  ))}
                </text>

                {node.role !== 'trigger' && (
                  <circle cx={node.x} cy={node.y + node.h / 2} r={3} fill={node.accent} />
                )}
                <circle
                  cx={node.x + node.w}
                  cy={node.y + node.h / 2}
                  r={3}
                  fill={node.accent}
                />
              </g>
            );
          })}

          {/* 3. Render Edge Condition Pills On Top (Collision-Free) */}
          {edges.map((re, idx) => {
            if (!re.edge.label || re.pillW === 0) return null;
            const isLoop = Boolean(re.edge.isLoop);
            return (
              <g key={`pill-${re.edge.from}-${re.edge.to}-${idx}`}>
                <rect
                  x={re.labelX - re.pillW / 2}
                  y={re.labelY - 8}
                  width={re.pillW}
                  height={16}
                  rx={8}
                  fill="#0B0F1A"
                  stroke={re.accent}
                  strokeOpacity={0.65}
                  strokeWidth={1}
                />
                <text
                  x={re.labelX}
                  y={re.labelY + 3}
                  textAnchor="middle"
                  fill={re.accent}
                  fontSize={8.5}
                  fontWeight={700}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {isLoop ? `↺ ${re.edge.label}` : re.edge.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Telemetry Bar (Modal) or Compact Card Footer */}
      {interactive ? (
        <div className="relative z-10 mt-3 rounded-xl border border-white/[0.08] bg-[#0A0E17]/90 px-4 py-2.5 font-mono text-[11px]">
          {activeNode ? (
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: activeNode.accent }}
                />
                <span className="font-semibold text-white">{activeNode.label}</span>
                <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-[#4CD7F6] uppercase">
                  {activeNode.sublabel || activeNode.role}
                </span>
                {activeNode.description && (
                  <span className="text-[#C7C4D7]">— {activeNode.description}</span>
                )}
              </div>
              {activeNode.latency && (
                <span className="shrink-0 font-semibold text-[#4EDEA3]">
                  Latency: {activeNode.latency}
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#908FA0]">
                {nodes.length}-node production DAG · {telemetryText}
              </span>
              <span className="text-[#4EDEA3]">Hover or click any node to inspect specs</span>
            </div>
          )}
        </div>
      ) : (
        <div className="relative z-10 mt-1 flex items-center justify-between border-t border-white/[0.05] pt-1.5 font-mono text-[10px] text-[#908FA0]">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4EDEA3] shadow-[0_0_6px_#4EDEA3]" />
            {telemetryText}
          </span>
          <span className="text-[#4CD7F6]">{nodes.length} nodes · live</span>
        </div>
      )}
    </div>
  );
}

export function CaseCoverImage({
  src,
  alt,
  category,
  techStack,
  workflowGraph,
  className = '',
  compact = false,
}: CaseCoverImageProps) {
  const [hasError, setHasError] = useState(false);

  if (src && !hasError) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setHasError(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <BranchedWorkflowDiagram
      title={alt}
      category={category}
      techStack={techStack}
      workflowGraph={workflowGraph}
      compact={compact}
      className={className}
    />
  );
}
