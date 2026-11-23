import type {
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  WorkflowNodeRole,
} from '../types/caseStudy';

const VALID_ROLES: WorkflowNodeRole[] = ['trigger', 'ai', 'router', 'action', 'alert'];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeRole(role: unknown): WorkflowNodeRole {
  if (typeof role === 'string' && VALID_ROLES.includes(role as WorkflowNodeRole)) {
    return role as WorkflowNodeRole;
  }
  return 'action';
}

export function sanitizeWorkflowGraph(raw: unknown): WorkflowGraph | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as {
    nodes?: unknown;
    edges?: unknown;
    telemetryLabel?: unknown;
  };

  if (!Array.isArray(candidate.nodes) || candidate.nodes.length === 0) {
    return null;
  }

  const occupied = new Set<string>();
  const usedIds = new Set<string>();
  const nodes: WorkflowNode[] = [];

  for (let i = 0; i < candidate.nodes.length && nodes.length < 9; i += 1) {
    const item = candidate.nodes[i];
    if (!item || typeof item !== 'object') continue;
    const n = item as Record<string, unknown>;

    const baseId =
      typeof n.id === 'string' && n.id.trim() ? n.id.trim() : `node-${i + 1}`;
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);

    const label =
      typeof n.label === 'string' && n.label.trim() ? n.label.trim() : `Step ${i + 1}`;
    let col =
      typeof n.col === 'number' && Number.isFinite(n.col) ? clamp(n.col, 0, 4) : clamp(i, 0, 4);
    let row =
      typeof n.row === 'number' && Number.isFinite(n.row) ? clamp(n.row, 0, 3) : 1;

    while (occupied.has(`${col}:${row}`)) {
      if (row < 3) {
        row += 1;
      } else if (col < 4) {
        col += 1;
        row = 0;
      } else {
        break;
      }
    }
    occupied.add(`${col}:${row}`);

    nodes.push({
      id,
      label,
      sublabel:
        typeof n.sublabel === 'string' && n.sublabel.trim() ? n.sublabel.trim() : undefined,
      role: sanitizeRole(n.role),
      col,
      row,
      description:
        typeof n.description === 'string' && n.description.trim()
          ? n.description.trim()
          : undefined,
      latency:
        typeof n.latency === 'string' && n.latency.trim() ? n.latency.trim() : undefined,
    });
  }

  if (nodes.length === 0) return null;

  const validIds = new Set(nodes.map((n) => n.id));
  const edges: WorkflowEdge[] = [];
  if (Array.isArray(candidate.edges)) {
    for (const item of candidate.edges) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      const from = typeof e.from === 'string' ? e.from.trim() : '';
      const to = typeof e.to === 'string' ? e.to.trim() : '';
      if (!from || !to || from === to || !validIds.has(from) || !validIds.has(to)) {
        continue;
      }
      edges.push({
        from,
        to,
        label: typeof e.label === 'string' && e.label.trim() ? e.label.trim() : undefined,
        isLoop: Boolean(e.isLoop),
      });
    }
  }

  const telemetryLabel =
    typeof candidate.telemetryLabel === 'string' && candidate.telemetryLabel.trim()
      ? candidate.telemetryLabel.trim()
      : 'Avg latency: 180ms';

  return { nodes, edges, telemetryLabel };
}

export function buildFallbackGraphFromStack(
  techStack: string[],
  category = 'Automation',
): WorkflowGraph {
  const clean = techStack.map((s) => s.trim()).filter(Boolean);
  const trigger = clean[0] || 'Webhook Trigger';
  const ai = clean[1] || 'AI Orchestrator';
  const out1 = clean[2] || 'CRM Sync';
  const out2 = clean[3] || 'Auto-Action';
  const out3 = clean[4] || 'Ops Alerts';

  return {
    telemetryLabel: `${category} · Live`,
    nodes: [
      {
        id: 'trigger',
        label: trigger,
        sublabel: 'INGEST',
        role: 'trigger',
        col: 0,
        row: 1,
        latency: '35ms',
        description: `Captures inbound events from ${trigger} and normalizes the payload.`,
      },
      {
        id: 'ai-hub',
        label: ai,
        sublabel: 'AI ENGINE',
        role: 'ai',
        col: 1,
        row: 1,
        latency: '280ms',
        description: `Evaluates context, classifies intent, and enriches structured fields via ${ai}.`,
      },
      {
        id: 'out-1',
        label: out1,
        sublabel: 'SYNC',
        role: 'action',
        col: 2,
        row: 0,
        latency: '110ms',
        description: `Updates records and deal stages automatically in ${out1}.`,
      },
      {
        id: 'out-2',
        label: out2,
        sublabel: 'ACTION',
        role: 'action',
        col: 2,
        row: 2,
        latency: '140ms',
        description: `Executes downstream client workflow step via ${out2}.`,
      },
      {
        id: 'out-3',
        label: out3,
        sublabel: 'NOTIFY',
        role: 'alert',
        col: 3,
        row: 1,
        latency: '65ms',
        description: `Dispatches real-time status & exception alerts to ${out3}.`,
      },
    ],
    edges: [
      { from: 'trigger', to: 'ai-hub' },
      { from: 'ai-hub', to: 'out-1', label: 'Sync' },
      { from: 'ai-hub', to: 'out-2', label: 'Execute' },
      { from: 'out-1', to: 'out-3' },
      { from: 'out-2', to: 'out-3' },
    ],
  };
}

export interface GenerateGraphRequest {
  title: string;
  category: string;
  problem: string;
  architecture: string;
  techStack: string[];
  customPrompt?: string;
}

export interface GenerateGraphResult {
  graph: WorkflowGraph;
  engine: 'serverless' | 'local';
  model: string;
  fallbackFrom?: {
    model: string;
    status: number;
  };
}

export interface ConsultantMessage {
  role: 'user' | 'model';
  text: string;
  model?: string;
}

export interface ConsultantResult {
  reply: string;
  model: string;
  fallbackFrom?: {
    model: string;
    status: number;
  };
}

export function generateLocalSmartGraph(req: GenerateGraphRequest): WorkflowGraph {
  const corpus = `${req.customPrompt ?? ''} ${req.title} ${req.category} ${req.problem} ${req.architecture} ${req.techStack.join(' ')}`.toLowerCase();
  const stack = req.techStack.map((s) => s.trim()).filter(Boolean);
  const pick = (idx: number, fallback: string) => stack[idx] || fallback;

  if (/notion|sql|audit|report|digest|anomal|invoice|ocr|csv|sheet/.test(corpus)) {
    return {
      telemetryLabel: 'Batch AI enriched',
      nodes: [
        {
          id: 'cron',
          label: pick(0, 'Scheduled Cron'),
          sublabel: 'TRIGGER',
          role: 'trigger',
          col: 0,
          row: 1,
          latency: '20ms',
          description: 'Triggers nightly data pull and validation window.',
        },
        {
          id: 'ingest',
          label: pick(1, 'Data Warehouse'),
          sublabel: 'INGEST',
          role: 'action',
          col: 1,
          row: 1,
          latency: '140ms',
          description: 'Extracts incremental records and normalizes schema.',
        },
        {
          id: 'ai',
          label: pick(2, 'Python + AI Audit'),
          sublabel: 'AI ENGINE',
          role: 'ai',
          col: 2,
          row: 1,
          latency: '410ms',
          description: 'Runs deterministic checks and LLM anomaly scoring.',
        },
        {
          id: 'alert',
          label: pick(3, 'Anomaly Alert Bot'),
          sublabel: 'ALERT',
          role: 'alert',
          col: 3,
          row: 0,
          latency: '85ms',
          description: 'Dispatches urgent discrepancy alerts with root-cause summary.',
        },
        {
          id: 'report',
          label: pick(4, 'Executive Digest'),
          sublabel: 'REPORT',
          role: 'action',
          col: 3,
          row: 2,
          latency: '95ms',
          description: 'Publishes verified KPI summary to leadership dashboard.',
        },
      ],
      edges: [
        { from: 'cron', to: 'ingest' },
        { from: 'ingest', to: 'ai' },
        { from: 'ai', to: 'alert', label: 'Flagged' },
        { from: 'ai', to: 'report', label: 'Clean' },
      ],
    };
  }

  return buildFallbackGraphFromStack(stack, req.category || 'Automation');
}

export async function generateWorkflowGraphWithAI(
  req: GenerateGraphRequest,
): Promise<GenerateGraphResult> {
  const composedPrompt = [
    `Case Study Title: ${req.title || 'B2B AI Automation'}`,
    `Category: ${req.category || 'Automation'}`,
    `Tech Stack Hints: ${req.techStack.join(', ') || 'n8n, AI, CRM, Telegram'}`,
    `Problem: ${req.problem || 'N/A'}`,
    `Architecture Description: ${req.architecture || 'N/A'}`,
    req.customPrompt ? `Custom Architecture Instructions: ${req.customPrompt}` : '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 1950);

  const response = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'diagram',
      prompt: composedPrompt,
    }),
  });

  let payload: {
    graph?: unknown;
    model?: string;
    fallbackFrom?: { model: string; status: number };
    error?: string;
  } = {};

  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    // Non-JSON response (e.g., plain Vite dev server without Vercel CLI)
    throw new Error(
      `Serverless endpoint /api/ai is unavailable (HTTP ${response.status}). Run via "vercel dev" or deploy to Vercel with GEMINI_API_KEY configured.`,
    );
  }

  if (!response.ok) {
    throw new Error(payload.error || `/api/ai returned HTTP ${response.status}.`);
  }

  const sanitized = sanitizeWorkflowGraph(payload.graph);
  if (!sanitized) {
    throw new Error('Server returned an invalid WorkflowGraph JSON.');
  }

  return {
    graph: sanitized,
    engine: 'serverless',
    model: payload.model || 'gemini',
    fallbackFrom: payload.fallbackFrom,
  };
}

export async function askAutomationConsultant(
  prompt: string,
  history: ConsultantMessage[] = [],
): Promise<ConsultantResult> {
  const response = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'assistant',
      prompt: prompt.trim().slice(0, 2000),
      history: history.slice(-8).map((m) => ({ role: m.role, text: m.text })),
    }),
  });

  let payload: {
    reply?: string;
    model?: string;
    fallbackFrom?: { model: string; status: number };
    error?: string;
  } = {};

  try {
    payload = (await response.json()) as typeof payload;
  } catch {
    throw new Error(
      'AI Consultant endpoint (/api/ai) requires Vercel Serverless runtime ("vercel dev" locally or deployed on Vercel).',
    );
  }

  if (!response.ok || !payload.reply) {
    throw new Error(payload.error || `Request failed (HTTP ${response.status}).`);
  }

  return {
    reply: payload.reply,
    model: payload.model || 'gemini',
    fallbackFrom: payload.fallbackFrom,
  };
}
