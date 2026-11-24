import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  Bot,
  CalendarCheck,
  GitBranch,
  MessageSquare,
  Play,
  Send,
  Zap,
} from 'lucide-react';

type ScenarioId = 'vip' | 'after-hours' | 'no-show';

interface WorkflowScenario {
  id: ScenarioId;
  label: string;
  triggerChannel: string;
  triggerPayload: string;
  aiModel: string;
  aiIntent: string;
  aiBudget: string;
  routerRule: string;
  bookerAction: string;
  syncAction: string;
  logs: string[];
  execTime: string;
}

const SCENARIOS: WorkflowScenario[] = [
  {
    id: 'vip',
    label: 'Scenario A: $5K+ VIP Lead',
    triggerChannel: 'IG / WhatsApp',
    triggerPayload: '"@sarah_arch: Looking to book full clinic automation audit..."',
    aiModel: 'Claude 3.5',
    aiIntent: 'Purchase Ready',
    aiBudget: '$8K – $12K',
    routerRule: 'Score = 96 → Auto-Calendar',
    bookerAction: 'Cal.com slot generated & texted < 3.8s',
    syncAction: 'HubSpot Deal created + Telegram Ops ping',
    logs: [
      '[00:00:00.012] Webhook Inbound: Instagram DM received from @sarah_arch',
      '[00:00:01.140] Evaluator OK: Intent=VIP_BUYER | Budget=$8K-$12K | Score=96',
      '[00:00:02.410] Auto-Booker: Priority Cal.com slot sent via Meta Cloud API',
      '[00:00:03.680] Sync Complete: HubSpot Deal #4821 + Telegram alert dispatched',
    ],
    execTime: '3.68s',
  },
  {
    id: 'after-hours',
    label: 'Scenario B: 2 AM After-Hours',
    triggerChannel: 'WhatsApp API',
    triggerPayload: '"Hi, do you have openings tomorrow & what is pricing?"',
    aiModel: 'GPT-4o',
    aiIntent: 'FAQ + Booking',
    aiBudget: 'Standard Tier',
    routerRule: 'After-Hours → Instant AI Concierge',
    bookerAction: 'FAQ answered + 2 slots offered in 4.1s',
    syncAction: 'CRM Lead logged + Morning digest queued',
    logs: [
      '[00:00:00.018] Webhook Inbound: WhatsApp message at 02:14 AM local',
      '[00:00:01.490] RAG Lookup: Grounded pricing & availability from Notion',
      '[00:00:02.980] Auto-Booker: 2 calendar links delivered — slot confirmed',
      '[00:00:04.120] Sync Complete: Zero lead leakage overnight',
    ],
    execTime: '4.12s',
  },
  {
    id: 'no-show',
    label: 'Scenario C: No-Show Recovery',
    triggerChannel: 'EMR / Calendar',
    triggerPayload: 'Event: Patient cancelled 4h before appointment',
    aiModel: 'n8n Agent',
    aiIntent: 'Slot Recovery',
    aiBudget: 'Waitlist Match',
    routerRule: 'Cancelled → Ping Top 3 Waitlist',
    bookerAction: '2-way SMS confirmed replacement in 2m',
    syncAction: 'Calendar updated + Front desk notified',
    logs: [
      '[00:00:00.010] Webhook Inbound: Calendar cancellation detected (Slot 14:00)',
      '[00:00:00.920] Waitlist Match: Found 3 pre-qualified patients nearby',
      '[00:00:02.150] SMS Dispatch: 1-tap rebook offer sent via Twilio/WhatsApp',
      '[00:00:03.240] Sync Complete: Slot refilled — $650 revenue protected',
    ],
    execTime: '3.24s',
  },
];

export function Hero() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>('vip');
  const [activeStep, setActiveStep] = useState<number>(0); // 0 = idle, 1..5 = running node
  const [visibleLogs, setVisibleLogs] = useState<number>(2);
  const timersRef = useRef<number[]>([]);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const handleSelectScenario = (id: ScenarioId) => {
    clearTimers();
    setScenarioId(id);
    setActiveStep(0);
    setVisibleLogs(2);
  };

  const runSimulation = () => {
    clearTimers();
    setActiveStep(1);
    setVisibleLogs(1);

    const schedule = [
      { delay: 550, step: 2, logs: 2 },
      { delay: 1150, step: 3, logs: 2 },
      { delay: 1700, step: 4, logs: 3 },
      { delay: 2250, step: 5, logs: 4 },
      { delay: 3200, step: 0, logs: 4 },
    ];

    schedule.forEach(({ delay, step, logs }) => {
      const id = window.setTimeout(() => {
        setActiveStep(step);
        setVisibleLogs(logs);
      }, delay);
      timersRef.current.push(id);
    });
  };

  const nodeCardClass = (stepNum: number) =>
    `relative rounded-xl border p-3.5 transition-all duration-300 ${
      activeStep === stepNum
        ? 'border-[#4CD7F6] bg-[#1C2336] shadow-[0_0_24px_rgba(76,215,246,0.28)] scale-[1.01]'
        : activeStep > stepNum
          ? 'border-[#4EDEA3]/40 bg-[#181E2B]'
          : 'border-white/[0.08] bg-[#181B25]/95 hover:border-[#C0C1FF]/25'
    }`;

  return (
    <section className="relative overflow-hidden border-b border-white/[0.06] pt-10 pb-10 sm:pt-14 sm:pb-14">
      {/* Ambient Obsidian Cybernetics Glows */}
      <div className="bg-obsidian-grid pointer-events-none absolute inset-0 opacity-45" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/4 h-[380px] w-[620px] -translate-x-1/2 rounded-full bg-[#8083FF]/12 blur-[130px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-32 right-0 h-[320px] w-[460px] rounded-full bg-[#4CD7F6]/10 blur-[120px]"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Copy, CTAs, KPI Strip, Infrastructure Badges */}
          <div className="flex min-w-0 flex-col justify-center lg:col-span-5">
            {/* Eyebrow Pill */}
            <div className="mb-6 inline-flex max-w-full w-fit items-center gap-2 rounded-full border border-[#4CD7F6]/20 bg-[#181B25]/90 px-3.5 py-1.5 shadow-sm">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#4EDEA3] animate-pulse shadow-[0_0_8px_#4EDEA3]" />
              <span className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#4CD7F6] uppercase sm:text-[11px] sm:tracking-[0.14em]">
                End-to-End B2B AI Systems &amp; Workflow Automation · US &amp; EU
              </span>
            </div>

            {/* Pain-driven B2B Headline */}
            <h1 className="font-display text-4xl font-bold tracking-[-0.03em] text-white sm:text-5xl lg:text-[54px] lg:leading-[1.09]">
              Stop Lead Leakage.{' '}
              <span className="bg-gradient-to-r from-[#4CD7F6] via-[#C0C1FF] to-[#ACEDFF] bg-clip-text text-transparent">
                Cut 15+ Hours
              </span>{' '}
              of Busywork Every Week.
            </h1>

            {/* Subheadline */}
            <p className="mt-5 text-base leading-relaxed text-[#C7C4D7] sm:text-[17px]">
              NoSleep Ops engineers production-grade AI systems and workflow infrastructure across
              sales, CRM, client fulfillment, and executive reporting—eliminating manual bottlenecks
              and running 24/7 with zero silent failures.
            </p>

            {/* Primary & Secondary Buttons */}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <a
                href="#free-audit"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-5 text-sm font-semibold text-white shadow-[0_0_26px_rgba(128,131,255,0.42)] transition-all hover:brightness-110 active:scale-[0.98]"
              >
                <span>Get a Free 2-Min Workflow Audit</span>
                <Zap className="h-4 w-4 fill-white/25" />
              </a>
              <a
                href="#case-studies"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#4CD7F6]/30 bg-[#181B25]/85 px-5 text-sm font-semibold text-[#DFE2EF] transition-all hover:border-[#4CD7F6]/60 hover:bg-[#4CD7F6]/10 hover:text-white"
              >
                <span>Explore Case Studies</span>
                <ArrowDownRight className="h-4 w-4 text-[#4CD7F6]" />
              </a>
            </div>

            {/* KPI Telemetry Strip */}
            <div className="mt-8 grid grid-cols-3 gap-3 rounded-2xl border border-white/[0.07] bg-[#181B25]/75 p-4 backdrop-blur-md">
              <div>
                <p className="font-display text-xl font-bold tracking-tight text-[#4CD7F6] sm:text-2xl">
                  &lt; 5s
                </p>
                <p className="mt-0.5 font-mono text-[10px] tracking-wider text-[#908FA0] uppercase">
                  Lead Response
                </p>
              </div>
              <div className="border-x border-white/[0.07] px-3">
                <p className="font-display text-xl font-bold tracking-tight text-[#C0C1FF] sm:text-2xl">
                  15+ hrs
                </p>
                <p className="mt-0.5 font-mono text-[10px] tracking-wider text-[#908FA0] uppercase">
                  Saved / Week
                </p>
              </div>
              <div className="pl-1">
                <p className="font-display text-xl font-bold tracking-tight text-[#4EDEA3] sm:text-2xl">
                  +40%
                </p>
                <p className="mt-0.5 font-mono text-[10px] tracking-wider text-[#908FA0] uppercase">
                  Booking Lift
                </p>
              </div>
            </div>

            {/* Spacer on mobile; full-width symmetrical 2x5 stack sits cleanly below the split grid */}
          </div>

          {/* Right Column: Custom Interactive Node-Workflow Preview Card */}
          <div className="min-w-0 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-[#C0C1FF]/15 bg-[#111622]/90 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85),0_0_40px_rgba(128,131,255,0.08)] backdrop-blur-xl">
              {/* Top Window Chrome */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#1C1F29]/95 px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FFB4AB]/75" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#4CD7F6]/60" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#4EDEA3]/75" />
                  </div>
                  <div className="hidden h-4 w-px bg-white/10 sm:block" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white sm:text-sm">
                        Pipeline: Lead Qualifier &amp; Auto-Booker
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#4EDEA3]/30 bg-[#00885D]/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4EDEA3]">
                        ● {activeStep > 0 ? 'EXECUTING' : 'ACTIVE'}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-[#908FA0]">
                      Runtime Engine: Node-Cluster v2.4 • Webhook Trigger
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={runSimulation}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#4CD7F6] px-3 py-1.5 text-xs font-bold text-[#003640] shadow-[0_0_16px_rgba(76,215,246,0.35)] transition-all hover:bg-[#6BE2FC] active:scale-95"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{activeStep > 0 ? 'Running...' : 'Test Workflow Flow'}</span>
                </button>
              </div>

              {/* Scenario Selector Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#141824] px-4 py-2.5 sm:px-5">
                <span className="font-mono text-[10px] tracking-wider text-[#908FA0] uppercase">
                  Select Scenario:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {SCENARIOS.map((item) => {
                    const selected = item.id === scenarioId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectScenario(item.id)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-all ${
                          selected
                            ? 'border border-[#C0C1FF]/30 bg-[#262A34] text-white shadow-sm'
                            : 'border border-transparent bg-[#1C1F29]/70 text-[#908FA0] hover:text-[#DFE2EF]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Visual Node Graph Canvas */}
              <div className="relative p-4 sm:p-5">
                <div className="bg-obsidian-grid pointer-events-none absolute inset-0 opacity-50" />

                <div className="relative z-10 space-y-4">
                  {/* Row 1: Nodes 1 & 2 */}
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {/* Node 1 */}
                    <div className={nodeCardClass(1)}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#4CD7F6]/15 text-[#4CD7F6]">
                            <MessageSquare className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-xs font-semibold text-white">
                            1. Inbound DM Trigger
                          </span>
                        </div>
                        <span className="rounded bg-[#4CD7F6]/15 px-2 py-0.5 font-mono text-[10px] text-[#4CD7F6]">
                          {scenario.triggerChannel}
                        </span>
                      </div>
                      <p className="rounded-lg border border-white/[0.05] bg-[#0A0E17]/80 px-2.5 py-2 font-mono text-[11px] text-[#C7C4D7]">
                        {scenario.triggerPayload}
                      </p>
                    </div>

                    {/* Node 2 */}
                    <div className={nodeCardClass(2)}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8083FF]/20 text-[#C0C1FF]">
                            <Bot className="h-3.5 w-3.5" />
                          </div>
                          <span className="text-xs font-semibold text-white">
                            2. Autonomous Evaluator
                          </span>
                        </div>
                        <span className="rounded bg-[#8083FF]/20 px-2 py-0.5 font-mono text-[10px] text-[#C0C1FF]">
                          {scenario.aiModel}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-lg border border-white/[0.05] bg-[#0A0E17]/80 px-2.5 py-1.5">
                          <span className="block font-mono text-[9px] text-[#908FA0] uppercase">
                            Intent
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#4EDEA3]">
                            {scenario.aiIntent}
                          </span>
                        </div>
                        <div className="rounded-lg border border-white/[0.05] bg-[#0A0E17]/80 px-2.5 py-1.5">
                          <span className="block font-mono text-[9px] text-[#908FA0] uppercase">
                            Tier / Budget
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#4CD7F6]">
                            {scenario.aiBudget}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Subtle Connector Divider */}
                  <div className="hidden items-center justify-center md:flex">
                    <div className="h-px w-2/3 bg-gradient-to-r from-transparent via-[#4CD7F6]/40 to-transparent" />
                  </div>

                  {/* Row 2: Nodes 3, 4, 5 */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <div className={nodeCardClass(3)}>
                      <div className="mb-1.5 flex items-center gap-2">
                        <GitBranch className="h-3.5 w-3.5 text-[#C0C1FF]" />
                        <span className="text-xs font-semibold text-white">3. Intent Router</span>
                      </div>
                      <p className="font-mono text-[11px] leading-snug text-[#C7C4D7]">
                        {scenario.routerRule}
                      </p>
                    </div>

                    <div className={nodeCardClass(4)}>
                      <div className="mb-1.5 flex items-center gap-2">
                        <CalendarCheck className="h-3.5 w-3.5 text-[#4EDEA3]" />
                        <span className="text-xs font-semibold text-white">4. Auto-Book Link</span>
                      </div>
                      <p className="font-mono text-[11px] leading-snug text-[#4EDEA3]">
                        {scenario.bookerAction}
                      </p>
                    </div>

                    <div className={nodeCardClass(5)}>
                      <div className="mb-1.5 flex items-center gap-2">
                        <Send className="h-3.5 w-3.5 text-[#4CD7F6]" />
                        <span className="text-xs font-semibold text-white">5. Sync &amp; Dispatch</span>
                      </div>
                      <p className="font-mono text-[11px] leading-snug text-[#C7C4D7]">
                        {scenario.syncAction}
                      </p>
                    </div>
                  </div>

                  {/* Live Telemetry Terminal */}
                  <div className="rounded-xl border border-white/[0.07] bg-[#0A0E17]/95 p-3.5 font-mono text-[11px]">
                    <div className="mb-2 flex items-center justify-between border-b border-white/[0.06] pb-2">
                      <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#908FA0] uppercase">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#4EDEA3]" />
                        Live Telemetry Terminal
                      </span>
                      <span className="text-[10px] text-[#4CD7F6]">
                        Execution: {activeStep > 0 ? '...' : scenario.execTime}
                      </span>
                    </div>
                    <div className="space-y-1 break-words">
                      {scenario.logs.slice(0, visibleLogs).map((line, i) => (
                        <p
                          key={i}
                          className={
                            i === visibleLogs - 1
                              ? 'text-[#4EDEA3]'
                              : i === 0
                                ? 'text-[#4CD7F6]'
                                : 'text-[#C7C4D7]'
                          }
                        >
                          {line}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Compact Full-Width Production Infrastructure Stack Bar */}
        <div className="mt-8 rounded-xl border border-white/[0.07] bg-[#0F131C]/85 px-3.5 py-3 backdrop-blur-md sm:px-4 sm:py-3.5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4CD7F6] shadow-[0_0_8px_#4CD7F6]" />
              <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#908FA0] uppercase">
                Built On Production Infrastructure
              </p>
            </div>
            <span className="font-mono text-[10px] font-semibold tracking-wider text-[#4CD7F6]/85 uppercase">
              20+ Production Integrations • 24/7 Monitored
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              // Orchestration & Code
              { label: 'n8n', dot: 'bg-[#4CD7F6]' },
              { label: 'Make', dot: 'bg-[#4CD7F6]' },
              { label: 'Zapier', dot: 'bg-[#4CD7F6]' },
              { label: 'Python', dot: 'bg-[#4CD7F6]' },
              { label: 'FastAPI', dot: 'bg-[#4CD7F6]' },
              { label: 'Docker', dot: 'bg-[#4CD7F6]' },
              { label: 'REST APIs & Webhooks', dot: 'bg-[#4CD7F6]' },
              // AI & LLMs
              { label: 'OpenAI GPT-4o', dot: 'bg-[#8083FF]' },
              { label: 'Claude 3.5', dot: 'bg-[#8083FF]' },
              { label: 'Gemini AI', dot: 'bg-[#8083FF]' },
              { label: 'RAG & Vector DB', dot: 'bg-[#8083FF]' },
              // Channels & Bots
              { label: 'Instagram Graph API', dot: 'bg-[#4EDEA3]' },
              { label: 'WhatsApp Cloud API', dot: 'bg-[#4EDEA3]' },
              { label: 'ManyChat', dot: 'bg-[#4EDEA3]' },
              { label: 'Telegram Bots', dot: 'bg-[#4EDEA3]' },
              // CRM, Data & Ops
              { label: 'HubSpot', dot: 'bg-[#C0C1FF]' },
              { label: 'Pipedrive', dot: 'bg-[#C0C1FF]' },
              { label: 'GoHighLevel', dot: 'bg-[#C0C1FF]' },
              { label: 'Notion', dot: 'bg-[#C0C1FF]' },
              { label: 'Google Workspace', dot: 'bg-[#C0C1FF]' },
              { label: 'Supabase / PostgreSQL', dot: 'bg-[#C0C1FF]' },
              { label: 'Stripe', dot: 'bg-[#C0C1FF]' },
              { label: 'Calendly', dot: 'bg-[#C0C1FF]' },
            ].map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#181B25] px-2.5 py-1 font-mono text-[11px] font-medium text-[#DFE2EF] transition-colors hover:border-[#4CD7F6]/40 hover:bg-[#1C2130] hover:text-white"
              >
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.dot}`} />
                <span>{item.label}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
