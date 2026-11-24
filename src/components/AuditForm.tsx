import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, Lock, Rocket, ShieldCheck, Video } from 'lucide-react';
import type { AuditFormPayload } from '../types/caseStudy';

interface AuditFormProps {
  prefilledNotes?: string;
}

const BOTTLENECKS = [
  'Slow DM Replies',
  'Manual Bookings',
  'Missed Follow-ups',
  'CRM / Sheets Routine',
] as const;

const COOLDOWN_KEY = 'aivan_audit_last_submit_ts';
const COOLDOWN_MS = 30_000;

export function AuditForm({ prefilledNotes }: AuditFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [businessUrl, setBusinessUrl] = useState('');
  const [bottleneck, setBottleneck] = useState<string>(BOTTLENECKS[0]);
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [mountedAt] = useState(() => Date.now());
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [usedDemoMode, setUsedDemoMode] = useState(false);

  useEffect(() => {
    if (prefilledNotes) {
      setNotes(prefilledNotes);
      if (status === 'success') {
        setStatus('idle');
      }
    }
  }, [prefilledNotes, status]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    // Silent honeypot trap for automated spam bots
    if (honeypot.trim().length > 0) {
      setStatus('success');
      return;
    }

    // Reject instant sub-second bot submissions
    if (Date.now() - mountedAt < 1200) {
      setErrorMessage('Please take a moment to review your details before submitting.');
      setStatus('error');
      return;
    }

    // Client-side 30s submission cooldown
    try {
      const lastTs = Number(localStorage.getItem(COOLDOWN_KEY) || '0');
      const remaining = Math.ceil((COOLDOWN_MS - (Date.now() - lastTs)) / 1000);
      if (lastTs > 0 && remaining > 0) {
        setErrorMessage(`Please wait ${remaining}s before submitting another audit request.`);
        setStatus('error');
        return;
      }
    } catch {
      // Ignore storage restrictions
    }

    if (!name.trim() || !email.trim() || !businessUrl.trim()) {
      setErrorMessage('Please fill in your name, work email, and company or website URL.');
      setStatus('error');
      return;
    }

    setStatus('submitting');
    setErrorMessage('');

    const payload: AuditFormPayload = {
      name: name.trim(),
      email: email.trim(),
      contact: `${name.trim()} (${email.trim()})`,
      company: businessUrl.trim(),
      businessUrl: businessUrl.trim(),
      bottleneck,
      notes: notes.trim(),
      sourcePage: typeof window !== 'undefined' ? window.location.pathname : '/',
      submittedAt: new Date().toISOString(),
      source: 'NoSleep Ops Portfolio',
    };

    try {
      const response = await fetch('/api/lead', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      let data: { ok?: boolean; mode?: 'live' | 'demo'; error?: string } = {};
      try {
        data = (await response.json()) as typeof data;
      } catch {
        // Plain `vite dev` without Vercel runtime returns HTML 404 for /api/lead
        if (import.meta.env.DEV) {
          console.info('[Local Dev Fallback] Lead payload:', payload);
          setUsedDemoMode(true);
          setStatus('success');
          return;
        }
        throw new Error(`Submission failed (HTTP ${response.status}).`);
      }

      if (!response.ok || !data.ok) {
        throw new Error(data.error || `Submission failed (HTTP ${response.status}).`);
      }

      try {
        localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
      } catch {
        // Ignore storage restrictions
      }
      setUsedDemoMode(data.mode === 'demo');
      setStatus('success');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not submit your request. Please try again shortly.',
      );
      setStatus('error');
    }
  };

  const resetForm = () => {
    setName('');
    setEmail('');
    setBusinessUrl('');
    setBottleneck(BOTTLENECKS[0]);
    setNotes('');
    setStatus('idle');
    setErrorMessage('');
  };

  return (
    <section id="free-audit" className="relative overflow-x-clip py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[380px] w-[min(700px,100vw)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8083FF]/10 blur-[140px]"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Pitch & Guarantees */}
          <div className="min-w-0 lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#4CD7F6] uppercase">
                No Sales Call Required
              </span>
              <span className="h-px w-8 bg-[#4CD7F6]/40" />
            </div>

            <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] text-white sm:text-4xl">
              Get a Custom 2-Minute Video Workflow Audit.
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-[#C7C4D7] sm:text-base">
              Tell us where your operations bleed time. Within 48 hours, our automation architect
              records a personalized Loom teardown showing the exact n8n/Make pipeline architecture
              to solve it.
            </p>

            <ul className="mt-7 space-y-3.5 text-sm text-[#DFE2EF]">
              {[
                'Zero pushy sales calls — just actionable systems architecture',
                'Custom diagram of nodes, webhooks, and recommended tool stack',
                'Clear ROI calculation for weekly hours saved vs implementation cost',
              ].map((bullet) => (
                <li key={bullet} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4EDEA3]" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            {/* Leadership Credibility Card */}
            <div className="mt-8 flex items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-[#141824]/90 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C0C1FF]/30 bg-[#8083FF]/15 font-display text-sm font-extrabold text-white">
                NS
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Led by NoSleep Ops Engineering</p>
                <p className="text-xs text-[#908FA0]">
                  Personally reviewed by senior B2B automation architects
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Frosted Glass Form Card */}
          <div className="min-w-0 lg:col-span-7">
            <div className="rounded-3xl border border-[#C0C1FF]/15 bg-[#141824]/90 p-6 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] pb-5">
                <div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Request Your 2-Min Teardown
                  </h3>
                  <p className="mt-1 text-xs text-[#908FA0] sm:text-sm">
                    Delivered directly to your inbox, Slack, or Telegram.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#4EDEA3]/30 bg-[#00885D]/20 px-3 py-1 font-mono text-[11px] font-semibold text-[#4EDEA3]">
                  <Video className="h-3.5 w-3.5" />
                  48h Delivery
                </span>
              </div>

              {status === 'success' ? (
                <div className="mt-6 rounded-2xl border border-[#4EDEA3]/30 bg-[#00885D]/12 p-8 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#4EDEA3]/15 text-[#4EDEA3]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h4 className="mt-4 font-display text-lg font-bold text-white">
                    Audit Request Received
                  </h4>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#C7C4D7]">
                    We&apos;re reviewing <span className="font-semibold text-white">{businessUrl}</span>{' '}
                    for <span className="font-semibold text-[#4EDEA3]">{bottleneck}</span> and will
                    send your 2-minute video breakdown to{' '}
                    <span className="font-semibold text-white">{email}</span> within 48 hours.
                  </p>
                  {usedDemoMode && (
                    <p className="mt-3 font-mono text-[11px] text-[#908FA0]">
                      Demo mode active: set LEAD_WEBHOOK_URL in Vercel env to forward leads to
                      Make/n8n/Apps Script.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={resetForm}
                    className="mt-6 inline-flex items-center rounded-xl border border-white/15 bg-[#1C1F29] px-4 py-2 text-xs font-semibold text-[#DFE2EF] transition-colors hover:border-[#4CD7F6]/40 hover:text-[#4CD7F6]"
                  >
                    Submit another request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  {/* Honeypot field — hidden from humans, catches spam bots */}
                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="audit-company-ext">Leave this field empty</label>
                    <input
                      id="audit-company-ext"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="audit-name"
                        className="mb-1.5 block text-xs font-semibold text-[#DFE2EF]"
                      >
                        Your Name *
                      </label>
                      <input
                        id="audit-name"
                        type="text"
                        required
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Alex Rivera"
                        className="w-full rounded-xl border border-white/12 bg-[#0A0E17] px-4 py-3 text-sm text-white placeholder-[#64748B] transition-all focus:border-[#4CD7F6] focus:outline-none focus:ring-2 focus:ring-[#4CD7F6]/25"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="audit-email"
                        className="mb-1.5 block text-xs font-semibold text-[#DFE2EF]"
                      >
                        Work Email *
                      </label>
                      <input
                        id="audit-email"
                        type="email"
                        required
                        maxLength={160}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="alex@company.com"
                        className="w-full rounded-xl border border-white/12 bg-[#0A0E17] px-4 py-3 text-sm text-white placeholder-[#64748B] transition-all focus:border-[#4CD7F6] focus:outline-none focus:ring-2 focus:ring-[#4CD7F6]/25"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="audit-url"
                      className="mb-1.5 block text-xs font-semibold text-[#DFE2EF]"
                    >
                      Company / Website or Instagram URL *
                    </label>
                    <input
                      id="audit-url"
                      type="text"
                      required
                      maxLength={240}
                      value={businessUrl}
                      onChange={(e) => setBusinessUrl(e.target.value)}
                      placeholder="https://company.com or @yourbrand"
                      className="w-full rounded-xl border border-white/12 bg-[#0A0E17] px-4 py-3 text-sm text-white placeholder-[#64748B] transition-all focus:border-[#4CD7F6] focus:outline-none focus:ring-2 focus:ring-[#4CD7F6]/25"
                    />
                  </div>

                  {/* Selectable Bottleneck Pills */}
                  <div>
                    <span className="mb-2 block text-xs font-semibold text-[#DFE2EF]">
                      Biggest Operational Bottleneck
                    </span>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {BOTTLENECKS.map((item) => {
                        const selected = bottleneck === item;
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => setBottleneck(item)}
                            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all ${
                              selected
                                ? 'border-[#8083FF] bg-[#8083FF]/20 text-white shadow-[0_0_20px_rgba(128,131,255,0.22)]'
                                : 'border-white/10 bg-[#0A0E17]/90 text-[#C7C4D7] hover:border-[#4CD7F6]/35 hover:text-white'
                            }`}
                          >
                            <span>{item}</span>
                            <span
                              className={`h-2.5 w-2.5 rounded-full border ${
                                selected
                                  ? 'border-[#C0C1FF] bg-[#4CD7F6] shadow-[0_0_8px_#4CD7F6]'
                                  : 'border-[#464554] bg-transparent'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional Notes */}
                  <div>
                    <label
                      htmlFor="audit-notes"
                      className="mb-1.5 block text-xs font-semibold text-[#DFE2EF]"
                    >
                      Optional Notes (Current Tools / Monthly Volume)
                    </label>
                    <textarea
                      id="audit-notes"
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., We receive ~300 Instagram DMs/week and use HubSpot + Calendly..."
                      className="w-full resize-none rounded-xl border border-white/12 bg-[#0A0E17] px-4 py-3 text-sm text-white placeholder-[#64748B] transition-all focus:border-[#4CD7F6] focus:outline-none focus:ring-2 focus:ring-[#4CD7F6]/25"
                    />
                  </div>

                  {status === 'error' && errorMessage && (
                    <div className="rounded-xl border border-[#FFB4AB]/30 bg-[#93000A]/30 px-4 py-3 text-xs text-[#FFDAD6]">
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={status === 'submitting'}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-6 text-sm font-semibold text-white shadow-[0_0_28px_rgba(128,131,255,0.4)] transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {status === 'submitting' ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending Request...
                      </>
                    ) : (
                      <>
                        <span>Send My Free 2-Min Video Audit</span>
                        <Rocket className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  {/* Micro Trust Footnote */}
                  <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-1 font-mono text-[11px] text-[#908FA0]">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="h-3 w-3 text-[#4CD7F6]" />
                      100% Confidential
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3 w-3 text-[#4EDEA3]" />
                      Zero spam guarantee
                    </span>
                    <span>Under 2-minute video</span>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
