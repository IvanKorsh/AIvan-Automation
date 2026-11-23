import { BellRing, RefreshCw, ShieldCheck } from 'lucide-react';

const PILLARS = [
  {
    icon: ShieldCheck,
    accent: 'border-[#4CD7F6]/30 bg-[#4CD7F6]/12 text-[#4CD7F6]',
    title: 'Setup + Low-Cost Monthly Retainer',
    description:
      'Transparent one-time build followed by a predictable low-cost care retainer. No proprietary lock-in—workflows live in your dedicated n8n or Make instances and you own 100% of the code.',
  },
  {
    icon: BellRing,
    accent: 'border-[#4EDEA3]/30 bg-[#4EDEA3]/12 text-[#4EDEA3]',
    title: 'Unified 24/7 Error Monitoring & Auto-Alerts',
    description:
      'Webhook failures, API schema changes, or LLM token caps trigger automatic dead-letter fallback queues. Critical exceptions ping our on-call engineering team in under 15 seconds.',
  },
  {
    icon: RefreshCw,
    accent: 'border-[#C0C1FF]/30 bg-[#8083FF]/15 text-[#C0C1FF]',
    title: 'Continuous Prompt & Workflow Updates',
    description:
      'As your pricing, offers, and CRM fields evolve—or faster models ship—we benchmark prompts, tune routing thresholds, and keep conversion rates climbing.',
  },
];

const UPTIME_BARS = [
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.72, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
];

const FLEET_SERVICES = [
  { name: 'n8n Production Engine', status: 'HEALTHY', color: 'text-[#4EDEA3]' },
  { name: 'Make Inbound Catchers', status: 'ACTIVE', color: 'text-[#4CD7F6]' },
  { name: 'Claude / OpenAI APIs', status: 'OPTIMAL', color: 'text-[#C0C1FF]' },
  { name: 'WhatsApp Cloud Gateway', status: 'SYNCED', color: 'text-[#4EDEA3]' },
];

const STREAM_LOGS = [
  { time: '[15:42:01]', text: 'Webhook payload dispatched → Pipeline #204', badge: '200 OK (238ms)', color: 'text-[#4EDEA3]' },
  { time: '[15:42:04]', text: 'Intent tokenized → Routing Cal.com auto-link', badge: 'Delivered', color: 'text-[#4CD7F6]' },
  { time: '[15:42:08]', text: 'HubSpot pipeline update — Sarah M. ($8,500)', badge: 'CRM Synced', color: 'text-[#C0C1FF]' },
];

export function MonitoringSection() {
  return (
    <section
      id="monitoring"
      className="relative overflow-x-clip border-y border-white/[0.06] bg-[#0D121D] py-20 sm:py-28"
    >
      <div className="bg-obsidian-grid pointer-events-none absolute inset-0 opacity-35" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left: Heading + 3 Pillars */}
          <div className="min-w-0 lg:col-span-6">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#4EDEA3] uppercase">
                Managed AI Partnership
              </span>
              <span className="h-px w-8 bg-[#4EDEA3]/40" />
            </div>

            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-white sm:text-4xl">
              We Don&apos;t Just Build It and Vanish.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#C7C4D7] sm:text-base">
              Autonomous infrastructure fails when left unattended. We act as your fractional AI
              engineering team and 24/7 reliability response crew.
            </p>

            <div className="mt-8 space-y-4">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="flex items-start gap-4 rounded-2xl border border-white/[0.07] bg-[#141824]/90 p-5 transition-all hover:border-[#C0C1FF]/25 hover:bg-[#181D2B]"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${pillar.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">
                        {pillar.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#C7C4D7]">
                        {pillar.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Live Fleet Telemetry / System Health 99.98% Uptime Widget */}
          <div className="min-w-0 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-[#4CD7F6]/20 bg-[#121724]/95 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.85),0_0_45px_-15px_rgba(78,222,163,0.2)] backdrop-blur-xl">
              {/* Top Telemetry Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#181D2B] px-4 py-4 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#4EDEA3] opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#4EDEA3]" />
                  </span>
                  <span className="font-display text-sm font-semibold text-white">
                    Live Fleet Telemetry
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[#4EDEA3]/30 bg-[#00885D]/25 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#4EDEA3]">
                    System Health: 99.98% Uptime
                  </span>
                  <span className="hidden font-mono text-[10px] text-[#908FA0] sm:inline">
                    Cluster us-east-1
                  </span>
                </div>
              </div>

              <div className="p-4 sm:p-6">
                {/* 3 KPI Metrics Row */}
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  <div className="min-w-0 rounded-xl border border-white/[0.06] bg-[#0A0E17]/80 p-2.5 sm:p-3.5">
                    <p className="truncate font-mono text-[9px] tracking-wider text-[#908FA0] uppercase sm:text-[10px]">
                      Avg Latency
                    </p>
                    <p className="mt-1 font-display text-lg font-bold text-[#4CD7F6] sm:text-2xl">
                      4.2s
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[9px] text-[#4EDEA3] sm:text-[10px]">
                      99.4% &lt; 5s
                    </p>
                  </div>

                  <div className="min-w-0 rounded-xl border border-white/[0.06] bg-[#0A0E17]/80 p-2.5 sm:p-3.5">
                    <p className="truncate font-mono text-[9px] tracking-wider text-[#908FA0] uppercase sm:text-[10px]">
                      Error Rate
                    </p>
                    <p className="mt-1 font-display text-lg font-bold text-[#4EDEA3] sm:text-2xl">
                      0.00%
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[9px] text-[#908FA0] sm:text-[10px]">
                      Self-healed: 12
                    </p>
                  </div>

                  <div className="min-w-0 rounded-xl border border-white/[0.06] bg-[#0A0E17]/80 p-2.5 sm:p-3.5">
                    <p className="truncate font-mono text-[9px] tracking-wider text-[#908FA0] uppercase sm:text-[10px]">
                      Events Today
                    </p>
                    <p className="mt-1 font-display text-lg font-bold text-[#C0C1FF] sm:text-2xl">
                      14,824
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[9px] text-[#4EDEA3] sm:text-[10px]">
                      +18% vs yest.
                    </p>
                  </div>
                </div>

                {/* 90-day Uptime Bar Strip */}
                <div className="mt-5 rounded-xl border border-white/[0.06] bg-[#0A0E17]/75 p-3.5">
                  <div className="mb-2 flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#908FA0] uppercase">90-Day Uptime Matrix</span>
                    <span className="font-semibold text-[#4EDEA3]">99.98% SLA</span>
                  </div>
                  <div className="flex h-6 items-end gap-1" aria-label="90-day uptime history">
                    {UPTIME_BARS.map((val, i) => (
                      <div
                        key={i}
                        className={`flex-1 rounded-[2px] ${
                          val === 1 ? 'h-full bg-[#4EDEA3]/80' : 'h-4/5 bg-amber-400/80'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* 2x2 Service Health Grid */}
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {FLEET_SERVICES.map((svc) => (
                    <div
                      key={svc.name}
                      className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#181B25]/80 px-3.5 py-2.5 text-xs"
                    >
                      <span className="flex items-center gap-2 text-[#DFE2EF]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#4EDEA3]" />
                        {svc.name}
                      </span>
                      <span className={`font-mono text-[10px] font-semibold ${svc.color}`}>
                        {svc.status}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Real-Time Stream Log */}
                <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#0A0E17]/95 p-3.5 font-mono text-[11px]">
                  <p className="mb-2 text-[10px] tracking-wider text-[#908FA0] uppercase">
                    Real-Time Stream:
                  </p>
                  <div className="space-y-1.5">
                    {STREAM_LOGS.map((entry, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2">
                        <span className="truncate text-[#C7C4D7]">
                          <span className="text-[#908FA0]">{entry.time}</span> {entry.text}
                        </span>
                        <span className={`shrink-0 text-[10px] font-semibold ${entry.color}`}>
                          {entry.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
