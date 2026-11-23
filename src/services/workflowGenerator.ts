import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  WorkflowNodeRole,
} from '../types/caseStudy';

const VALID_ROLES: WorkflowNodeRole[] = ['trigger', 'ai', 'router', 'action', 'alert'];

export const isGeminiConfigured = Boolean(import.meta.env.VITE_GEMINI_API_KEY?.trim());
export const GEMINI_MODEL =
  import.meta.env.VITE_GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
export const GEMINI_FALLBACK_CHAIN = Array.from(
  new Set([
    GEMINI_MODEL,
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-flash-lite-latest',
  ]),
);
const FALLBACK_HTTP_STATUSES = new Set([503, 429, 404, 408, 504]);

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
  engine: 'edge-function' | 'gemini' | 'local';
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
  // 1. Production Secure Path: Supabase Edge Function (GEMINI_API_KEY stays 100% server-side)
  if (isSupabaseConfigured && supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session) {
      const { data, error } = await supabase.functions.invoke('generate-workflow', {
        body: req,
      });

      if (!error && data?.graph) {
        const sanitized = sanitizeWorkflowGraph(data.graph);
        if (sanitized) {
          return {
            graph: sanitized,
            engine: 'edge-function',
            model: typeof data.model === 'string' ? data.model : GEMINI_MODEL,
            fallbackFrom: data.fallbackFrom,
          };
        }
      }

      // If no local client key is present, surface the Edge Function error clearly
      const localKey = import.meta.env.VITE_GEMINI_API_KEY?.trim();
      if (!localKey) {
        const msg =
          (data as { error?: string } | null)?.error ||
          error?.message ||
          'Supabase Edge Function "generate-workflow" failed.';
        throw new Error(msg);
      }
    }
  }

  // 2. Local Dev Path: Direct browser call when VITE_GEMINI_API_KEY is set in local .env
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY?.trim();

  if (!apiKey) {
    await new Promise((resolve) => setTimeout(resolve, 350));
    return {
      graph: generateLocalSmartGraph(req),
      engine: 'local',
      model: 'local-smart-parser',
    };
  }

  const systemPrompt = `You are a senior B2B AI workflow systems architect.
Design a bespoke, non-generic directed workflow graph JSON that authentically reflects THIS specific automation's architecture.

STRICT JSON SCHEMA (return ONLY valid JSON, no markdown fences):
{
  "telemetryLabel": "short 2-4 word metric like 'Avg latency: 140ms' or 'Zero silent failures'",
  "nodes": [
    {
      "id": "short-kebab-id",
      "label": "Concise 2-3 word node name (max 22 chars)",
      "sublabel": "1-2 word UPPERCASE tag like TRIGGER, AI HUB, ENRICH, SYNC, ALERT",
      "role": "trigger | ai | router | action | alert",
      "col": 0,
      "row": 0,
      "description": "1 concise technical sentence explaining what this step does",
      "latency": "short metric like '35ms', '290ms', '1.2s', '< 15s', or '24h Timer'"
    }
  ],
  "edges": [
    {
      "from": "source-node-id",
      "to": "target-node-id",
      "label": "optional 1-word label ONLY on conditional branches or loops (omit on plain sequential edges)",
      "isLoop": false
    }
  ]
}

CRITICAL ANTI-TEMPLATE & TOPOLOGY DIVERSITY RULES:
- Create 5 to 8 nodes across col 0..4 and row 0..3. NEVER put two nodes on the same (col, row).
- DO NOT default to a generic "2 inputs -> hub -> diamond -> 3 outputs" template! Match the REAL logic of the case study using whichever topology fits best:
  1. Multi-stage linear pipeline with side enrichment/logging branches (e.g. col 0 -> col 1 -> col 2 -> col 3 -> col 4 on row 1, with an async side node at row 0 or row 2 — NO 'router' diamond needed).
  2. Multi-source collector (2-3 sources in col 0 converging into a normalizer/AI engine in col 1, then cascading into 2 downstream stages).
  3. Cascading / staged pipeline (Trigger -> Stage 1 Filter/Enrich -> Stage 2 AI Processor -> Split Action & Alert).
  4. Event-driven recovery or nurture pipeline (only use "isLoop": true when there is genuinely a retry queue or timed follow-up loop, and place the looping source node on the bottom row so the loop arcs cleanly underneath).
- Use role="router" ONLY when there is a real IF/SWITCH decision gate; otherwise use "trigger", "ai", "action", and "alert".
- Keep edge labels sparse (0 to 3 labeled edges max) so the diagram stays clean and legible.
- Every edge's "from" and "to" MUST match a node id in "nodes".`;

  const userPrompt = `Case Study Title: ${req.title || 'B2B AI Automation'}
Category: ${req.category || 'Automation'}
Tech Stack Hints: ${req.techStack.join(', ') || 'n8n, AI, CRM, Telegram'}
Problem: ${req.problem || 'N/A'}
Architecture Description: ${req.architecture || 'N/A'}
${req.customPrompt ? `Custom Architecture Instructions: ${req.customPrompt}` : ''}`;

  const fullPrompt = `${systemPrompt}\n\n---\n${userPrompt}`;

  async function callModel(
    modelName: string,
  ): Promise<
    | { ok: true; graph: WorkflowGraph }
    | { ok: false; status: number; message: string }
  > {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 14000);

    let response: Response;
    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey!)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: fullPrompt }],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.65,
            },
          }),
        },
      );
    } catch (err) {
      window.clearTimeout(timeoutId);
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      return {
        ok: false,
        status: aborted ? 504 : 503,
        message: aborted ? 'Request timed out (14s)' : 'Network error',
      };
    } finally {
      window.clearTimeout(timeoutId);
    }

    if (!response.ok) {
      let detail = '';
      try {
        const errJson = (await response.json()) as { error?: { message?: string } };
        detail = errJson.error?.message || '';
      } catch {
        detail = await response.text().catch(() => '');
      }
      return {
        ok: false,
        status: response.status,
        message: `HTTP ${response.status}${detail ? `: ${detail}` : ''}`,
      };
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return {
        ok: false,
        status: 500,
        message: `Returned non-JSON output: ${cleaned.slice(0, 120)}`,
      };
    }

    const sanitized = sanitizeWorkflowGraph(parsed);
    if (!sanitized) {
      return {
        ok: false,
        status: 500,
        message: 'Returned an empty or invalid WorkflowGraph JSON.',
      };
    }

    return { ok: true, graph: sanitized };
  }

  const failures: Array<{ model: string; status: number; message: string }> = [];

  for (let i = 0; i < GEMINI_FALLBACK_CHAIN.length; i += 1) {
    const modelName = GEMINI_FALLBACK_CHAIN[i];
    const attempt = await callModel(modelName);

    if (attempt.ok) {
      const lastFailure = failures[failures.length - 1];
      return {
        graph: attempt.graph,
        engine: 'gemini',
        model: modelName,
        ...(lastFailure
          ? {
              fallbackFrom: {
                model: lastFailure.model,
                status: lastFailure.status,
              },
            }
          : {}),
      };
    }

    failures.push({
      model: modelName,
      status: attempt.status,
      message: attempt.message,
    });

    // Only advance to the next fallback tier on 503, 429, or 404
    const hasNext = i < GEMINI_FALLBACK_CHAIN.length - 1;
    if (!hasNext || !FALLBACK_HTTP_STATUSES.has(attempt.status)) {
      break;
    }
  }

  const summary = failures.map((f) => `"${f.model}" (${f.message})`).join(' → ');
  throw new Error(`Live API failed: ${summary}.`);
}
