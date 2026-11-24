import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bot,
  Instagram,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import { CONTACT_CONFIG } from '../config/contact';
import {
  askAutomationConsultant,
  type ConsultantMessage,
} from '../services/workflowGenerator';

interface AiConsultantProps {
  onBookAutomation: (summary: string) => void;
}

const QUICK_PROMPTS = [
  'End-to-end CRM sync, lead qualification & automated follow-ups',
  'Automated client onboarding, fulfillment & invoicing pipeline',
  'AI operations reporting, Notion/SQL audits & executive alerts',
] as const;

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part.replace(/\*\*/g, '')}</span>;
  });
}

export function AiConsultant({ onBookAutomation }: AiConsultantProps) {
  const [messages, setMessages] = useState<ConsultantMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyFallback, setBusyFallback] = useState<'en' | 'ua' | null>(null);

  const submitPrompt = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || loading) return;

    const isUkrainian = /[\u0400-\u04FF]/.test(trimmed);
    setBusyFallback(null);
    setInput('');
    const nextHistory: ConsultantMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const result = await askAutomationConsultant(trimmed, messages);
      setMessages([
        ...nextHistory,
        {
          role: 'model',
          text: result.reply,
        },
      ]);
    } catch {
      // Never expose raw API error chains or model names to visitors
      setBusyFallback(isUkrainian ? 'ua' : 'en');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitPrompt(input);
  };

  const handleBookClick = (aiReply: string) => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.text ?? '';
    const prefill = lastUserMsg
      ? `Blueprint request: ${lastUserMsg}\n\nAI Summary: ${aiReply.slice(0, 260)}...`
      : aiReply.slice(0, 320);
    onBookAutomation(prefill);
    const auditEl = document.getElementById('free-audit');
    auditEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <section
        id="ai-consultant"
        className="relative overflow-x-clip border-t border-white/[0.06] py-16 sm:py-24"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[340px] w-[min(680px,100vw)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#4CD7F6]/8 blur-[130px]"
        />

        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-8 text-center">
            <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#4CD7F6]/25 bg-[#141824] px-3.5 py-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#4CD7F6]" />
              <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#4CD7F6] uppercase">
                Interactive AI Solutions Architect
              </span>
            </div>
            <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-white sm:text-4xl">
              AI Automation Blueprint Consultant
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-[#C7C4D7] sm:text-base">
              Describe any operational bottleneck across sales, CRM, fulfillment, or reporting—get a
              tailored 3-stage system blueprint, estimated weekly hours reclaimed, and turnkey
              delivery timeline.
            </p>
          </div>

          {/* Glassmorphic Consultant Card */}
          <div className="overflow-hidden rounded-3xl border border-[#C0C1FF]/18 bg-[#111622]/92 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_40px_rgba(76,215,246,0.08)] backdrop-blur-xl">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#181D2B]/90 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#4CD7F6]/30 bg-[#4CD7F6]/12 text-[#4CD7F6]">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-display text-sm font-semibold text-white">
                    NoSleep Ops Solutions Architect
                  </p>
                  <p className="font-mono text-[10px] text-[#4EDEA3]">
                    ● Online · Turnkey B2B Blueprint Engine
                  </p>
                </div>
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setBusyFallback(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[11px] text-[#C7C4D7] transition-colors hover:border-[#4CD7F6]/40 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  New Blueprint
                </button>
              )}
            </div>

            <div className="p-5 sm:p-6">
              {/* Quick-Prompt Chips */}
              <div className="mb-5">
                <p className="mb-2 font-mono text-[10px] tracking-wider text-[#908FA0] uppercase">
                  Try a common B2B bottleneck:
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={loading}
                      onClick={() => void submitPrompt(chip)}
                      className="rounded-xl border border-[#4CD7F6]/25 bg-[#181B25] px-3.5 py-2 text-left text-xs font-medium text-[#DFE2EF] transition-all hover:border-[#4CD7F6]/60 hover:bg-[#4CD7F6]/12 hover:text-white disabled:opacity-50"
                    >
                      ✨ {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Conversation Thread */}
              {messages.length > 0 && (
                <div className="mb-5 max-h-[420px] space-y-4 overflow-y-auto pr-1">
                  {messages.map((msg, idx) => (
                    <div
                      key={idx}
                      className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      {msg.role === 'model' && (
                        <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#4CD7F6]/30 bg-[#4CD7F6]/15 text-[#4CD7F6]">
                          <Bot className="h-3.5 w-3.5" />
                        </div>
                      )}

                      <div
                        className={`max-w-[90%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed sm:max-w-[82%] ${
                          msg.role === 'user'
                            ? 'border border-[#8083FF]/35 bg-[#8083FF]/18 text-white'
                            : 'border border-white/[0.08] bg-[#0A0E17]/90 text-[#DFE2EF]'
                        }`}
                      >
                        <div className="whitespace-pre-line break-words">
                          {msg.role === 'model' ? renderFormattedText(msg.text) : msg.text}
                        </div>

                        {msg.role === 'model' && (
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.07] pt-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleBookClick(msg.text)}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_18px_rgba(128,131,255,0.35)] transition-all hover:brightness-110"
                              >
                                <span>Book This Automation</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                              <a
                                href={CONTACT_CONFIG.instagramUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C0C1FF]/30 bg-[#141824] px-3 py-2 text-xs font-semibold text-[#C0C1FF] transition-colors hover:border-[#C0C1FF]/60 hover:bg-[#8083FF]/15 hover:text-white"
                              >
                                <Instagram className="h-3 w-3" />
                                {CONTACT_CONFIG.instagramHandle}
                              </a>
                              <a
                                href={CONTACT_CONFIG.telegramUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#4CD7F6]/30 bg-[#141824] px-3 py-2 text-xs font-semibold text-[#4CD7F6] transition-colors hover:border-[#4CD7F6]/60 hover:bg-[#4CD7F6]/10"
                              >
                                <Send className="h-3 w-3" />
                                Telegram
                              </a>
                            </div>
                            <span className="font-mono text-[10px] text-[#908FA0]">
                              NoSleep Ops Architect
                            </span>
                          </div>
                        )}
                      </div>

                      {msg.role === 'user' && (
                        <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1C1F29] text-[#C7C4D7]">
                          <User className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>
                  ))}

                  {loading && (
                    <div className="flex items-center gap-3">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#4CD7F6]/30 bg-[#4CD7F6]/15 text-[#4CD7F6]">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      </div>
                      <div className="rounded-2xl border border-white/[0.08] bg-[#0A0E17]/80 px-4 py-3 font-mono text-xs text-[#4CD7F6]">
                        Designing your automation blueprint...
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Friendly High-Traffic Fallback Banner (Never Exposes Raw API Logs) */}
              {busyFallback && (
                <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#4CD7F6]/25 bg-[#141A29]/95 p-4 text-xs leading-relaxed text-[#DFE2EF] sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-xl">
                    {busyFallback === 'ua'
                      ? 'Наш AI-архітектор зараз обробляє високе навантаження. Опишіть задачу у формі безкоштовного аудиту нижче або напишіть нам у Telegram — підготуємо персональний план автоматизації протягом 2 годин.'
                      : 'Our AI architect is currently handling high traffic. Describe your task in our Free Audit Form below or message us directly on Telegram for a custom blueprint within 2 hours.'}
                  </p>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <a
                      href="#free-audit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(128,131,255,0.35)] transition-all hover:brightness-110"
                    >
                      <span>{busyFallback === 'ua' ? 'Форма аудиту' : 'Use Free Audit Form'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                    <a
                      href={CONTACT_CONFIG.telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#4CD7F6]/35 bg-[#0A0E17] px-3.5 py-2 text-xs font-semibold text-[#4CD7F6] transition-colors hover:border-[#4CD7F6] hover:bg-[#4CD7F6]/10"
                    >
                      <Send className="h-3 w-3" />
                      Telegram
                    </a>
                  </div>
                </div>
              )}

              {/* Input Form */}
              <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  maxLength={2000}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={loading}
                  placeholder="Describe your operational bottleneck (e.g., 'Manual CRM updates, slow client onboarding, and weekly reporting')..."
                  className="flex-1 rounded-xl border border-white/12 bg-[#0A0E17] px-4 py-3 text-sm text-white placeholder-[#64748B] transition-all focus:border-[#4CD7F6] focus:outline-none focus:ring-2 focus:ring-[#4CD7F6]/25 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#4CD7F6] px-5 text-sm font-bold text-[#003640] shadow-[0_0_20px_rgba(76,215,246,0.3)] transition-all hover:bg-[#6BE2FC] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <span>Generate Blueprint</span>
                      <Send className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Subtle Floating Quick-Trigger Pill */}
      <a
        href="#ai-consultant"
        aria-label="Open AI Automation Blueprint Consultant"
        className="fixed right-4 bottom-4 z-30 inline-flex items-center gap-2 rounded-full border border-[#4CD7F6]/40 bg-[#111622]/90 px-4 py-2.5 font-mono text-xs font-semibold text-[#4CD7F6] shadow-[0_10px_30px_rgba(0,0,0,0.65),0_0_20px_rgba(76,215,246,0.2)] backdrop-blur-xl transition-all hover:-translate-y-0.5 hover:border-[#4CD7F6] hover:bg-[#182236] hover:text-white sm:right-6 sm:bottom-6"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">AI Blueprint</span>
      </a>
    </>
  );
}
