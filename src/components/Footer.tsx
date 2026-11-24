import { Link } from 'react-router-dom';
import { Instagram, Send } from 'lucide-react';
import { CONTACT_CONFIG } from '../config/contact';

export function Footer() {
  return (
    <footer className="border-t border-white/[0.06] bg-[#070A12] pt-12 pb-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Row */}
        <div className="flex flex-col justify-between gap-8 border-b border-white/[0.06] pb-8 md:flex-row md:items-center">
          {/* Brand + Tagline */}
          <div className="max-w-md">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#4CD7F6]/30 bg-[#181B25] font-display text-[11px] font-extrabold text-white">
                <span>NS</span>
                <span className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[#4EDEA3]" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-base font-bold text-white">NoSleep Ops</span>
                <a
                  href={CONTACT_CONFIG.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[11px] text-[#4CD7F6] transition-colors hover:text-[#ACEDFF]"
                >
                  {CONTACT_CONFIG.instagramHandle}
                </a>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#908FA0]">
              End-to-end AI systems and workflow automation across operations, sales, CRM,
              fulfillment, and executive reporting for US &amp; European B2B companies.
            </p>
          </div>

          {/* Direct Contact & SLA Pill */}
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={CONTACT_CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#C0C1FF]/25 bg-[#141824] px-4 py-2 text-xs font-semibold text-[#DFE2EF] transition-all hover:border-[#C0C1FF]/60 hover:bg-[#8083FF]/15 hover:text-white"
            >
              <Instagram className="h-3.5 w-3.5 text-[#C0C1FF]" />
              <span>{CONTACT_CONFIG.instagramHandle}</span>
            </a>

            <a
              href={CONTACT_CONFIG.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#4CD7F6]/25 bg-[#141824] px-4 py-2 text-xs font-semibold text-[#DFE2EF] transition-all hover:border-[#4CD7F6]/60 hover:bg-[#4CD7F6]/10 hover:text-[#4CD7F6]"
            >
              <Send className="h-3.5 w-3.5 text-[#4CD7F6]" />
              <span>Telegram</span>
            </a>

            <div className="inline-flex items-center gap-2 rounded-full border border-[#4EDEA3]/25 bg-[#00885D]/15 px-3.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#4EDEA3] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4EDEA3]" />
              SLA: 99.98% High Availability
            </div>
          </div>
        </div>

        {/* Bottom Row */}
        <div className="mt-6 flex flex-col items-center justify-between gap-4 text-xs text-[#908FA0] sm:flex-row">
          <p>© {new Date().getFullYear()} NoSleep Ops. Autonomous B2B operations infrastructure.</p>

          <div className="flex flex-wrap items-center gap-6">
            <a href="#case-studies" className="transition-colors hover:text-[#DFE2EF]">
              Case Studies
            </a>
            <a href="#ai-consultant" className="transition-colors hover:text-[#DFE2EF]">
              AI Blueprint
            </a>
            <a href="#monitoring" className="transition-colors hover:text-[#DFE2EF]">
              24/7 Monitoring
            </a>
            <a href="#free-audit" className="transition-colors hover:text-[#DFE2EF]">
              Free Audit
            </a>
            <a
              href={CONTACT_CONFIG.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-[#C0C1FF]"
            >
              Instagram
            </a>
            <a
              href={CONTACT_CONFIG.telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-[#4CD7F6]"
            >
              Telegram
            </a>
            <Link to="/admin" className="transition-colors hover:text-[#C0C1FF]">
              Admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
