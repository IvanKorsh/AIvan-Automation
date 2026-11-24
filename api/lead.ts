import type { VercelRequest, VercelResponse } from '@vercel/node';

interface LeadRequestBody {
  name?: string;
  email?: string;
  contact?: string;
  company?: string;
  businessUrl?: string;
  bottleneck?: string;
  notes?: string;
  sourcePage?: string;
  source?: string;
  submittedAt?: string;
  honeypot?: string;
}

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 5 * 60_000; // 5 minutes
const WEBHOOK_TIMEOUT_MS = 10_000;

const ipHits = new Map<string, number[]>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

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

async function readJsonBody(req: VercelRequest): Promise<LeadRequestBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as LeadRequestBody;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as LeadRequestBody;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as LeadRequestBody;
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

async function trySaveToSupabase(lead: {
  name: string;
  email: string;
  company_url: string;
  bottleneck: string;
  notes: string;
  source_page: string;
  source: string;
  submitted_at: string;
}): Promise<boolean> {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (!supabaseUrl || !supabaseKey || !isValidHttpUrl(supabaseUrl)) {
    return false;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);

  try {
    const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/leads`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(lead),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      console.warn(`[api/lead] Supabase leads insert skipped (HTTP ${resp.status}):`, errText.slice(0, 160));
      return false;
    }
    return true;
  } catch (err) {
    console.warn('[api/lead] Supabase leads insert failed gracefully:', err);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function forwardToWebhook(
  webhookUrl: string,
  payload: Record<string, string>,
): Promise<{ ok: boolean; status: number; detail?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);

  try {
    // redirect: 'follow' ensures Google Apps Script web apps (302 -> script.googleusercontent.com) succeed
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      return { ok: false, status: resp.status, detail: text.slice(0, 160) };
    }
    return { ok: true, status: resp.status };
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      status: aborted ? 504 : 502,
      detail: aborted ? 'Webhook timed out' : 'Webhook network error',
    };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed. Use POST.' });
    return;
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(ip);
  if (!rate.allowed) {
    sendJson(
      res,
      429,
      { ok: false, error: `Too many requests. Please wait ${rate.retryAfterSec}s and try again.` },
      { 'Retry-After': String(rate.retryAfterSec) },
    );
    return;
  }

  let body: LeadRequestBody;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid JSON payload.' });
    return;
  }

  // Silent honeypot trap for bots
  if (cleanStr(body.honeypot, 100).length > 0) {
    sendJson(res, 200, { ok: true, delivered: { webhook: false, supabase: false }, mode: 'live' });
    return;
  }

  const name = cleanStr(body.name, 120);
  const email = cleanStr(body.email, 160);
  const fallbackContact = cleanStr(body.contact, 160);
  const contact = fallbackContact || [name, email].filter(Boolean).join(' · ');
  const businessUrl = cleanStr(body.businessUrl || body.company, 240);
  const bottleneck = cleanStr(body.bottleneck, 120) || 'General Workflow Audit';
  const notes = cleanStr(body.notes, 2000);
  const sourcePage = cleanStr(body.sourcePage, 200) || '/';
  const source = cleanStr(body.source, 120) || 'NoSleep Ops Portfolio';
  const submittedAt = cleanStr(body.submittedAt, 60) || new Date().toISOString();

  if (!contact || !businessUrl) {
    sendJson(res, 400, {
      ok: false,
      error: 'Please provide your name/email and company or website URL.',
    });
    return;
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    sendJson(res, 400, {
      ok: false,
      error: 'Please enter a valid work email address.',
    });
    return;
  }

  const normalizedPayload: Record<string, string> = {
    name: name || contact,
    email,
    contact,
    company: businessUrl,
    businessUrl,
    bottleneck,
    notes,
    sourcePage,
    source,
    submittedAt,
  };

  // 1. Best-effort save to Supabase `leads` table (gracefully skipped if not configured)
  const savedToSupabase = await trySaveToSupabase({
    name: normalizedPayload.name,
    email: normalizedPayload.email,
    company_url: normalizedPayload.businessUrl,
    bottleneck: normalizedPayload.bottleneck,
    notes: normalizedPayload.notes,
    source_page: normalizedPayload.sourcePage,
    source: normalizedPayload.source,
    submitted_at: normalizedPayload.submittedAt,
  });

  // 2. Forward JSON POST to server-side LEAD_WEBHOOK_URL (Make.com / n8n / Google Apps Script)
  const webhookUrl = (process.env.LEAD_WEBHOOK_URL || '').trim();

  if (!webhookUrl) {
    if (savedToSupabase) {
      sendJson(res, 200, {
        ok: true,
        delivered: { webhook: false, supabase: true },
        mode: 'live',
      });
      return;
    }

    console.info('[api/lead] No LEAD_WEBHOOK_URL or Supabase leads table configured. Payload:', normalizedPayload);
    sendJson(res, 200, {
      ok: true,
      delivered: { webhook: false, supabase: false },
      mode: 'demo',
    });
    return;
  }

  if (!isValidHttpUrl(webhookUrl)) {
    console.error('[api/lead] Invalid LEAD_WEBHOOK_URL format.');
    sendJson(res, 500, {
      ok: false,
      error: 'Lead capture endpoint is misconfigured. Please contact us via Telegram or Instagram.',
    });
    return;
  }

  const webhookResult = await forwardToWebhook(webhookUrl, normalizedPayload);
  if (!webhookResult.ok && !savedToSupabase) {
    console.error(
      `[api/lead] Webhook delivery failed (HTTP ${webhookResult.status}):`,
      webhookResult.detail,
    );
    sendJson(res, 502, {
      ok: false,
      error: 'Could not deliver your request right now. Please try again or reach out on Telegram.',
    });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    delivered: {
      webhook: webhookResult.ok,
      supabase: savedToSupabase,
    },
    mode: 'live',
  });
}
