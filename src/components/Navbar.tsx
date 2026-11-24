import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock, Menu, X } from 'lucide-react';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'Case Studies', href: '#case-studies' },
    { label: 'AI Blueprint', href: '#ai-consultant' },
    { label: '24/7 Monitoring', href: '#monitoring' },
    { label: 'Free Audit', href: '#free-audit' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#0A0E17]/82 backdrop-blur-xl shadow-[0_1px_12px_rgba(0,0,0,0.55)]">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <a
          href="#"
          className="group flex items-center gap-2.5 text-[#DFE2EF] transition-opacity hover:opacity-95"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#4CD7F6]/30 bg-[#1C1F29] font-display text-xs font-extrabold tracking-tight text-white shadow-[0_0_18px_rgba(76,215,246,0.18)] transition-all group-hover:border-[#4CD7F6]/55 group-hover:shadow-[0_0_24px_rgba(76,215,246,0.3)]">
            <span>NS</span>
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#4EDEA3] shadow-[0_0_6px_#4EDEA3]" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display text-base font-bold tracking-tight text-white">
              NoSleep
            </span>
            <span className="mt-0.5 font-mono text-[9px] font-semibold tracking-[0.22em] text-[#4CD7F6] uppercase">
              Ops · 24/7
            </span>
          </div>
        </a>

        {/* Desktop Centered Pill Nav */}
        <nav
          className="hidden items-center gap-1 rounded-full border border-white/[0.07] bg-[#181B25]/80 p-1 backdrop-blur-md md:flex"
          aria-label="Main navigation"
        >
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-4 py-1.5 text-sm font-medium text-[#C7C4D7] transition-all hover:bg-[#262A34] hover:text-white"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-3 md:flex">
          <a
            href="#free-audit"
            className="group inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-4 text-sm font-semibold text-white shadow-[0_0_24px_rgba(128,131,255,0.4)] transition-all hover:brightness-110 active:scale-[0.98]"
          >
            <span>Get Free Audit</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </a>
          <Link
            to="/admin"
            title="Admin Panel"
            aria-label="Admin Panel"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C0C1FF]/25 bg-[#1C1F29] text-[#C0C1FF] transition-all hover:border-[#4CD7F6]/45 hover:bg-[#262A34] hover:text-[#4CD7F6]"
          >
            <Lock className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile Actions */}
        <div className="flex items-center gap-2 md:hidden">
          <a
            href="#free-audit"
            className="inline-flex h-8 items-center justify-center rounded-lg bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-3 text-xs font-semibold text-white shadow-[0_0_16px_rgba(128,131,255,0.35)]"
          >
            Audit
          </a>
          <Link
            to="/admin"
            title="Admin Panel"
            aria-label="Admin Panel"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C0C1FF]/20 bg-[#1C1F29] text-[#C0C1FF]"
          >
            <Lock className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#181B25] text-[#DFE2EF] hover:bg-[#262A34]"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-white/[0.07] bg-[#0F131C]/95 px-4 py-4 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#C7C4D7] transition-colors hover:bg-[#1C1F29] hover:text-white"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#free-audit"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-4 text-sm font-semibold text-white shadow-[0_0_20px_rgba(128,131,255,0.35)]"
            >
              Get Free Audit
              <ArrowRight className="h-4 w-4" />
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
