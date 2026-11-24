import type { VercelRequest, VercelResponse } from '@vercel/node';

interface HistoryTurn {
  role: 'user' | 'model';
  text: string;
}

interface AiRequestBody {
  mode?: 'diagram' | 'assistant';
  prompt?: string;
  history?: HistoryTurn[];
}

const MAX_PROMPT_LENGTH = 2000;
const RATE_LIMIT_MAX = 15;
const RATE_LIMIT_WINDOW_MS = 60_000;
const PREFLIGHT_TIMEOUT_MS = 2_500;
const GENERATION_TIMEOUT_MS = 8_000;
const HEALTHY_MODEL_CACHE_TTL_MS = 180_000; // 3 minutes
const FALLBACK_HTTP_STATUSES = new Set([404, 408, 429, 500, 502, 503, 504]);

const MODEL_PRIORITY_LIST = [
  'gemini-3.5-flash',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
] as const;

// In-memory cache of last verified healthy model (warm serverless instance)
let cachedHealthyModel: { model: string; expiresAt: number } | null = null;

// In-memory sliding-window rate limiter per IP (warm serverless instance protection)
const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  // Periodic cleanup to keep memory bounded
  if (ipHits.size > 500) {
    for (const [key, timestamps] of ipHits.entries()) {
      const fresh = timestamps.filter((t) => t > windowStart);
      if (fresh.length === 0) ipHits.delete(key);
      else ipHits.set(key, fresh);
    }
  }

  const recent = (ipHits.get(ip) ?? []).filter((t) => t > windowStart);
  if (recent.length >= RATE_LIMIT_MAX) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    ipHits.set(ip, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  ipHits.set(ip, recent);
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req: VercelRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function sendJson(
  res: VercelResponse,
  statusCode: number,
  payload: unknown,
  extraHeaders?: Record<string, string>,
): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
  res.status(statusCode).json(payload);
}

async function readJsonBody(req: VercelRequest): Promise<AiRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as AiRequestBody;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as AiRequestBody;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as AiRequestBody;
}

function getCachedHealthyModel(): string | null {
  if (!cachedHealthyModel) return null;
  if (Date.now() >= cachedHealthyModel.expiresAt) {
    cachedHealthyModel = null;
    return null;
  }
  return cachedHealthyModel.model;
}

function setCachedHealthyModel(model: string): void {
  cachedHealthyModel = {
    model,
    expiresAt: Date.now() + HEALTHY_MODEL_CACHE_TTL_MS,
  };
}

function invalidateCachedHealthyModel(): void {
  cachedHealthyModel = null;
}

interface ProbeResult {
  ok: boolean;
  status: number;
  message: string;
}

async function probeModelHealth(
  modelName: string,
  apiKey: string,
): Promise<ProbeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PREFLIGHT_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'ok' }] }],
          generationConfig: { maxOutputTokens: 1 },
        }),
      },
    );

    if (response.status === 200) {
      return { ok: true, status: 200, message: 'OK' };
    }

    return {
      ok: false,
      status: response.status,
      message: `Preflight HTTP ${response.status}`,
    };
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      status: aborted ? 504 : 503,
      message: aborted ? 'Preflight timed out (2.5s)' : 'Preflight network error',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function resolveOrderedModels(
  apiKey: string,
  failures: Array<{ model: string; status: number; message: string }>,
): Promise<string[]> {
  const cached = getCachedHealthyModel();
  if (cached) {
    return [cached, ...MODEL_PRIORITY_LIST.filter((m) => m !== cached)];
  }

  for (let i = 0; i < MODEL_PRIORITY_LIST.length; i += 1) {
    const candidate = MODEL_PRIORITY_LIST[i];
    const probe = await probeModelHealth(candidate, apiKey);
    if (!probe.ok) {
      failures.push({
        model: candidate,
        status: probe.status,
        message: probe.message,
      });
      continue;
    }
    setCachedHealthyModel(candidate);
    return [candidate, ...MODEL_PRIORITY_LIST.slice(i + 1)];
  }

  return [];
}

const DIAGRAM_SYSTEM_PROMPT = `You are a senior B2B AI workflow systems architect.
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
  1. Multi-stage linear pipeline with side enrichment/logging branches (NO 'router' diamond needed).
  2. Multi-source collector (2-3 sources in col 0 converging into an AI engine in col 1, then cascading downstream).
  3. Cascading / staged pipeline (Trigger -> Filter/Enrich -> AI Processor -> Split Action & Alert).
  4. Event-driven recovery or nurture pipeline (only use "isLoop": true when there is genuinely a retry queue or timed follow-up loop).
- Use role="router" ONLY when there is a real IF/SWITCH decision gate.
- Keep edge labels sparse (0 to 3 labeled edges max).
- Every edge's "from" and "to" MUST match a node id in "nodes".`;

const ASSISTANT_SYSTEM_PROMPT = `You are the Senior Solutions Architect for NoSleep Ops (@nosleep.ops), a B2B AI systems & workflow automation engineering partner serving US and European companies.
We engineer end-to-end automation across business operations, sales pipelines, CRM hygiene, client fulfillment/onboarding, billing, and automated executive reporting—not just chatbots.
Respond in clean, authoritative B2B English by default (or match the user's language if they write in another language such as Ukrainian).

CRITICAL RULES:
- NEVER give step-by-step DIY instructions, tutorials, prompts, or expose exact internal node setups/recipes.
- NEVER paste raw URLs (like https://instagram.com/... or https://t.me/...) because the UI already has "Book This Automation", Instagram, and Telegram buttons directly below your message.
- Keep your reply concise (~120–160 words max) and ALWAYS finish your final sentence cleanly.

Structure every reply into 3 crisp, outcome-driven bullet points:
• **Custom 3-Stage System**: Name the 3 high-level operational stages we will engineer for them (e.g., 1. Automated Intake & Data Enrichment → 2. CRM / Fulfillment Orchestration → 3. Real-Time Exception Alerts & Executive Reporting).
• **Business Impact & Delivery**: Highlight concrete ROI (weekly hours reclaimed, zero dropped handoffs, faster cycle times) and note that **NoSleep Ops** builds, tests, and deploys the entire system turnkey in 3–5 days with 24/7 monitoring.
• **Next Step**: Invite them to click "Book This Automation" below for a free 2-minute video workflow audit or reach out to @nosleep.ops via Instagram or Telegram.`;

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  // 1. Rate limiting per IP
  const ip = getClientIp(req);
  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    sendJson(
      res,
      429,
      { error: `Rate limit exceeded. Please wait ${rate.retryAfterSec}s and try again.` },
      { 'Retry-After': String(rate.retryAfterSec) },
    );
    return;
  }

  // 2. Server-only API key check
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'Server environment variable GEMINI_API_KEY is not configured.',
    });
    return;
  }

  // 3. Parse & validate request body
  let body: AiRequestBody;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  const mode = body.mode;
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';

  if (mode !== 'diagram' && mode !== 'assistant') {
    sendJson(res, 400, { error: 'Invalid mode. Expected "diagram" or "assistant".' });
    return;
  }

  if (!prompt) {
    sendJson(res, 400, { error: 'Prompt is required.' });
    return;
  }

  if (prompt.length > MAX_PROMPT_LENGTH) {
    sendJson(res, 400, {
      error: `Prompt exceeds maximum length of ${MAX_PROMPT_LENGTH} characters.`,
    });
    return;
  }

  // Build Gemini contents payload
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  if (mode === 'diagram') {
    contents.push({
      role: 'user',
      parts: [{ text: `${DIAGRAM_SYSTEM_PROMPT}\n\n---\n${prompt}` }],
    });
  } else {
    const safeHistory = Array.isArray(body.history)
      ? body.history
          .filter(
            (h): h is HistoryTurn =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'model') &&
              typeof h.text === 'string' &&
              h.text.trim().length > 0,
          )
          .slice(-8)
          .map((h) => ({
            role: h.role,
            parts: [{ text: h.text.trim().slice(0, 1500) }],
          }))
      : [];

    contents.push(...safeHistory);
    contents.push({
      role: 'user',
      parts: [{ text: prompt }],
    });
  }

  const failures: Array<{ model: string; status: number; message: string }> = [];
  const modelChain = await resolveOrderedModels(apiKey, failures);

  for (let i = 0; i < modelChain.length; i += 1) {
    const modelName = modelChain[i];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GENERATION_TIMEOUT_MS);

    let response: Response;
    try {
      const requestPayload: Record<string, unknown> = {
        contents,
        generationConfig:
          mode === 'diagram'
            ? {
                responseMimeType: 'application/json',
                temperature: 0.65,
                maxOutputTokens: 2048,
              }
            : {
                temperature: 0.55,
                maxOutputTokens: 1024,
              },
      };

      if (mode === 'assistant') {
        requestPayload.systemInstruction = {
          parts: [{ text: ASSISTANT_SYSTEM_PROMPT }],
        };
      }

      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(requestPayload),
        },
      );
    } catch (err) {
      clearTimeout(timer);
      invalidateCachedHealthyModel();
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      const status = aborted ? 504 : 503;
      failures.push({
        model: modelName,
        status,
        message: aborted ? 'Request timed out (8s)' : 'Network error',
      });
      if (i < modelChain.length - 1) continue;
      break;
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      invalidateCachedHealthyModel();
      let detail = '';
      try {
        const errJson = (await response.json()) as { error?: { message?: string } };
        detail = errJson.error?.message || '';
      } catch {
        detail = await response.text().catch(() => '');
      }
      failures.push({
        model: modelName,
        status: response.status,
        message: `HTTP ${response.status}${detail ? `: ${detail.slice(0, 120)}` : ''}`,
      });
      if (i < modelChain.length - 1 && FALLBACK_HTTP_STATUSES.has(response.status)) {
        continue;
      }
      break;
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';

    if (!rawText) {
      invalidateCachedHealthyModel();
      failures.push({
        model: modelName,
        status: 500,
        message: 'Empty response from model',
      });
      if (i < modelChain.length - 1) continue;
      break;
    }

    // Refresh cache with the model that just succeeded
    setCachedHealthyModel(modelName);
    const lastFailure = failures[failures.length - 1];
    const fallbackMeta = lastFailure
      ? { fallbackFrom: { model: lastFailure.model, status: lastFailure.status } }
      : {};

    if (mode === 'diagram') {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      try {
        const parsed = JSON.parse(cleaned) as { nodes?: unknown; edges?: unknown };
        if (!parsed || !Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
          throw new Error('Missing nodes array');
        }
        sendJson(res, 200, {
          graph: parsed,
          model: modelName,
          ...fallbackMeta,
        });
        return;
      } catch (parseErr) {
        failures.push({
          model: modelName,
          status: 500,
          message: `Invalid JSON: ${parseErr instanceof Error ? parseErr.message : 'parse error'}`,
        });
        if (i < modelChain.length - 1) continue;
        break;
      }
    }

    // Assistant mode
    sendJson(res, 200, {
      reply: rawText,
      model: modelName,
      ...fallbackMeta,
    });
    return;
  }

  const summary = failures.map((f) => `"${f.model}" (${f.message})`).join(' → ');
  if (mode === 'assistant') {
    console.error('[api/ai assistant] All models failed:', summary);
    sendJson(res, 503, {
      error: 'HIGH_TRAFFIC',
    });
    return;
  }

  sendJson(res, 502, {
    error: `All live Gemini models failed: ${summary || 'Unknown error'}.`,
  });
}
