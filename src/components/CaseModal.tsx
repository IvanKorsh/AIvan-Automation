import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Cpu,
  TrendingUp,
  X,
} from 'lucide-react';
import type { CaseStudy } from '../types/caseStudy';
import { BranchedWorkflowDiagram, CaseCoverImage } from './CaseCoverPlaceholder';

interface CaseModalProps {
  caseStudy: CaseStudy | null;
  onClose: () => void;
}

export function CaseModal({ caseStudy, onClose }: CaseModalProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  useEffect(() => {
    setActiveImageIdx(0);
  }, [caseStudy?.id]);

  useEffect(() => {
    if (!caseStudy) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (caseStudy.images.length > 1) {
        if (event.key === 'ArrowRight') {
          setActiveImageIdx((prev) => (prev + 1) % caseStudy.images.length);
        } else if (event.key === 'ArrowLeft') {
          setActiveImageIdx(
            (prev) => (prev - 1 + caseStudy.images.length) % caseStudy.images.length,
          );
        }
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [caseStudy, onClose]);

  if (!caseStudy) return null;

  const images = caseStudy.images.filter(Boolean);
  const hasMultipleImages = images.length > 1;
  const resultLines = caseStudy.results_breakdown
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050810]/85 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#C0C1FF]/20 bg-[#0F131C]/98 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.9),0_0_40px_rgba(128,131,255,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close case study modal"
          className="absolute top-4 right-4 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0A0E17]/80 text-[#DFE2EF] backdrop-blur-md transition-colors hover:border-[#4CD7F6]/50 hover:bg-[#1C1F29] hover:text-[#4CD7F6]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Scrollable Content */}
        <div className="overflow-y-auto">
          {/* Full-Resolution Image Gallery (when screenshots are uploaded) */}
          {images.length > 0 && (
            <div className="relative aspect-[16/9] w-full border-b border-white/[0.08] bg-[#0A0E17]">
              <CaseCoverImage
                src={images[activeImageIdx]}
                alt={`${caseStudy.title} preview ${activeImageIdx + 1}`}
                category={caseStudy.category}
                techStack={caseStudy.tech_stack}
                workflowGraph={caseStudy.workflowGraph}
                className="object-contain sm:object-cover"
              />

              {hasMultipleImages && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length)
                    }
                    aria-label="Previous screenshot"
                    className="absolute top-1/2 left-3 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#0A0E17]/75 text-white backdrop-blur-md hover:border-[#4CD7F6]/50 hover:text-[#4CD7F6]"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                    aria-label="Next screenshot"
                    className="absolute top-1/2 right-3 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#0A0E17]/75 text-white backdrop-blur-md hover:border-[#4CD7F6]/50 hover:text-[#4CD7F6]"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <div className="absolute right-4 bottom-3 z-20 rounded-full border border-white/15 bg-[#0A0E17]/80 px-2.5 py-0.5 font-mono text-xs text-[#DFE2EF] backdrop-blur-md">
                    {activeImageIdx + 1} / {images.length}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Thumbnail Strip (when multiple screenshots uploaded) */}
          {hasMultipleImages && (
            <div className="flex gap-2 overflow-x-auto border-b border-white/[0.06] bg-[#0A0E17]/80 px-6 py-3">
              {images.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border transition-all ${
                    idx === activeImageIdx
                      ? 'border-[#4CD7F6] ring-2 ring-[#4CD7F6]/35'
                      : 'border-white/10 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={url}
                    alt={`Thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Body Details */}
          <div className="space-y-8 p-6 sm:p-8">
            {/* Header */}
            <div>
              <span className="inline-flex items-center rounded-full border border-[#4CD7F6]/30 bg-[#4CD7F6]/12 px-3 py-1 font-mono text-xs font-semibold text-[#4CD7F6]">
                {caseStudy.category}
              </span>
              <h2
                id="case-modal-title"
                className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                {caseStudy.title}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#C7C4D7] sm:text-base">
                {caseStudy.short_summary}
              </p>
            </div>

            {/* Highlighted Business Results & ROI Block */}
            <div className="rounded-2xl border border-[#4EDEA3]/30 bg-[#00885D]/12 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[#4EDEA3]">
                  <TrendingUp className="h-5 w-5" />
                  <h3 className="font-mono text-xs font-semibold tracking-wider uppercase">
                    Business Results &amp; ROI
                  </h3>
                </div>
                <span className="rounded-lg border border-[#4EDEA3]/35 bg-[#4EDEA3]/15 px-3 py-1 font-mono text-sm font-semibold text-[#6FFBBF]">
                  {caseStudy.key_metric}
                </span>
              </div>

              <div className="mt-4 space-y-2 text-sm leading-relaxed text-[#DFE2EF]">
                {resultLines.map((line, idx) => (
                  <p key={idx}>{line}</p>
                ))}
              </div>
            </div>

            {/* The Problem */}
            <div className="rounded-2xl border border-white/[0.06] bg-[#181B25]/70 p-5">
              <div className="mb-2.5 flex items-center gap-2 text-white">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                <h3 className="font-display text-base font-semibold">The Problem</h3>
              </div>
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#C7C4D7] sm:text-base">
                {caseStudy.problem}
              </p>
            </div>

            {/* How It Was Built (Architecture & Stack) */}
            <div className="rounded-2xl border border-white/[0.06] bg-[#181B25]/70 p-5">
              <div className="mb-3 flex items-center gap-2 text-white">
                <Cpu className="h-4 w-4 text-[#4CD7F6]" />
                <h3 className="font-display text-base font-semibold">
                  How It Was Built (Architecture &amp; Stack)
                </h3>
              </div>

              {/* Expanded Interactive Dynamic JSON DAG */}
              <div className="mb-5">
                <BranchedWorkflowDiagram
                  title={caseStudy.title}
                  category={caseStudy.category}
                  techStack={caseStudy.tech_stack}
                  workflowGraph={caseStudy.workflowGraph}
                  interactive
                />
              </div>

              <p className="whitespace-pre-line text-sm leading-relaxed text-[#C7C4D7] sm:text-base">
                {caseStudy.architecture}
              </p>

              {caseStudy.tech_stack.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {caseStudy.tech_stack.map((tool, idx) => (
                    <span
                      key={`${tool}-${idx}`}
                      className="rounded-lg border border-[#C0C1FF]/20 bg-[#1C1F29] px-2.5 py-1 font-mono text-xs text-[#DFE2EF]"
                    >
                      <span className="mr-1.5 text-[10px] text-[#4CD7F6]">0{idx + 1}</span>
                      {tool}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom CTA */}
            <div className="flex flex-col items-start justify-between gap-4 border-t border-white/[0.08] pt-6 sm:flex-row sm:items-center">
              <p className="text-sm text-[#C7C4D7]">
                Want a similar system tailored to your stack?
              </p>
              <a
                href="#free-audit"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#8083FF] to-[#494BD6] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(128,131,255,0.35)] transition-all hover:brightness-110"
              >
                Request Free 2-Min Audit
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
