# AIvan Automations — B2B AI & Workflow Automation Portfolio

Full-stack portfolio web application with an interactive case studies carousel, dynamic JSON-driven workflow DAG diagrams, detailed case study modals, 24/7 monitoring telemetry, anti-spam 2-minute audit request form, and a protected Admin Panel (`/admin`) with AI architecture generation.

## Quick Start (Runs Immediately Out of the Box)

```bash
npm install
npm run dev
```

Without Supabase environment keys configured, the app runs in **Local Demo Mode**:
- Pre-seeded with 4 real B2B AI automation case studies in `localStorage`.
- Visit `/admin` and sign in with the pre-filled demo credentials (`admin@aivan.ai` / `demo1234`).

## Production Deployment & Security Checklist

1. **Supabase Schema & Hardened RLS**:
   - Edit `public.is_admin()` in `supabase/schema.sql` with your real admin email.
   - Run `supabase/schema.sql` in **Supabase Dashboard → SQL Editor**.
   - In **Supabase Dashboard → Authentication → Providers → Email**, **disable "Allow new users to sign up"** and create your admin account manually under **Authentication → Users**.
2. **Server-Side Gemini Proxy (Keep `GEMINI_API_KEY` Out of the Browser)**:
   - Deploy the included Edge Function (`supabase/functions/generate-workflow/index.ts`):
     ```bash
     supabase secrets set GEMINI_API_KEY=your_real_gemini_key
     supabase functions deploy generate-workflow
     ```
   - In production (Vercel/Netlify), set ONLY `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_AUDIT_WEBHOOK_URL`, and `VITE_TELEGRAM_URL` — **do NOT set `VITE_GEMINI_API_KEY` in production**, so the Admin Panel automatically routes AI generation through your authenticated Supabase Edge Function.
3. **Security Headers**:
   - `vercel.json` is preconfigured with SPA rewrites and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
