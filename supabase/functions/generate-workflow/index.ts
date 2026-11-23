// Supabase Edge Function: Secure Server-Side Gemini Architecture Generator
// Deploy with:
//   supabase secrets set GEMINI_API_KEY=your_real_key
//   supabase functions deploy generate-workflow
//
// Keeps GEMINI_API_KEY 100% on the server and requires an authenticated Supabase admin JWT.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const FALLBACK_HTTP_STATUSES = new Set([503, 429, 404, 408, 504]);

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  try {
    // 1. Verify authenticated Supabase admin JWT
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized: invalid or expired session' }), {
        status: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    // 2. Read server-only Gemini secret
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({ error: 'Server secret GEMINI_API_KEY is not configured.' }),
        {
          status: 500,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        },
      );
    }

    const primaryModel = Deno.env.get('GEMINI_MODEL')?.trim() || 'gemini-4-hydrogen';
    const modelChain = Array.from(
      new Set([
        primaryModel,
        'gemini-3.8-flash',
        'gemini-3.6-flash',
        'gemini-3.5-flash',
        'gemini-3.5-flash-lite',
        'gemini-flash-lite-latest',
      ]),
    );

    const body = (await req.json()) as {
      title?: string;
      category?: string;
      problem?: string;
      architecture?: string;
      techStack?: string[];
      customPrompt?: string;
    };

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
- DO NOT default to a generic "2 inputs -> hub -> diamond -> 3 outputs" template! Match the REAL logic of the case study (linear pipeline with side enrichment, multi-source collector, cascading pipeline, or event-driven recovery loop).
- Use role="router" ONLY when there is a real IF/SWITCH decision gate.
- Keep edge labels sparse (0 to 3 labeled edges max).`;

    const userPrompt = `Case Study Title: ${body.title || 'B2B AI Automation'}
Category: ${body.category || 'Automation'}
Tech Stack Hints: ${(body.techStack ?? []).join(', ') || 'n8n, AI, CRM, Telegram'}
Problem: ${body.problem || 'N/A'}
Architecture Description: ${body.architecture || 'N/A'}
${body.customPrompt ? `Custom Architecture Instructions: ${body.customPrompt}` : ''}`;

    const fullPrompt = `${systemPrompt}\n\n---\n${userPrompt}`;
    const failures: Array<{ model: string; status: number; message: string }> = [];

    for (let i = 0; i < modelChain.length; i += 1) {
      const modelName = modelChain[i];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);

      let resp: Response;
      try {
        resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.65,
              },
            }),
          },
        );
      } catch (err) {
        clearTimeout(timer);
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        const status = aborted ? 504 : 503;
        failures.push({
          model: modelName,
          status,
          message: aborted ? 'Timed out (14s)' : 'Network error',
        });
        if (i < modelChain.length - 1) continue;
        break;
      } finally {
        clearTimeout(timer);
      }

      if (!resp.ok) {
        let detail = '';
        try {
          const errJson = (await resp.json()) as { error?: { message?: string } };
          detail = errJson.error?.message || '';
        } catch {
          detail = await resp.text().catch(() => '');
        }
        failures.push({
          model: modelName,
          status: resp.status,
          message: `HTTP ${resp.status}${detail ? `: ${detail}` : ''}`,
        });
        if (i < modelChain.length - 1 && FALLBACK_HTTP_STATUSES.has(resp.status)) {
          continue;
        }
        break;
      }

      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const graph = JSON.parse(cleaned);
      const lastFailure = failures[failures.length - 1];

      return new Response(
        JSON.stringify({
          graph,
          model: modelName,
          ...(lastFailure
            ? { fallbackFrom: { model: lastFailure.model, status: lastFailure.status } }
            : {}),
        }),
        {
          status: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        },
      );
    }

    const summary = failures.map((f) => `"${f.model}" (${f.message})`).join(' → ');
    return new Response(JSON.stringify({ error: `Live API failed: ${summary}.` }), {
      status: 502,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal server error' }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      },
    );
  }
});
