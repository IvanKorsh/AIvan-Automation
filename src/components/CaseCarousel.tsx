import { useCallback, useEffect, useMemo, useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, TrendingUp } from 'lucide-react';
import type { CaseStudy } from '../types/caseStudy';
import { CaseCoverImage } from './CaseCoverPlaceholder';

interface CaseCarouselProps {
  cases: CaseStudy[];
  loading: boolean;
  onSelectCase: (caseStudy: CaseStudy) => void;
}

export function CaseCarousel({ cases, loading, onSelectCase }: CaseCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isLoopable = cases.length >= 2;

  // Strictly enforce display_order ascending everywhere
  const sortedCases = useMemo(
    () =>
      [...cases].sort((a, b) => {
        if (a.display_order !== b.display_order) {
          return a.display_order - b.display_order;
        }
        return (b.created_at ?? '').localeCompare(a.created_at ?? '');
      }),
    [cases],
  );

  // Seamless 3x circular clone track: [prefix, middle, suffix]
  const loopItems = useMemo(() => {
    if (!isLoopable) {
      return sortedCases.map((item) => ({ item, renderKey: item.id }));
    }
    return [
      ...sortedCases.map((item) => ({ item, renderKey: `pre-${item.id}` })),
      ...sortedCases.map((item) => ({ item, renderKey: `mid-${item.id}` })),
      ...sortedCases.map((item) => ({ item, renderKey: `post-${item.id}` })),
    ];
  }, [sortedCases, isLoopable]);

  const getCardStep = useCallback((): number => {
    const el = trackRef.current;
    if (!el) return 360;
    const firstCard = el.querySelector<HTMLElement>('[data-case-card]');
    return firstCard ? firstCard.offsetWidth + 24 : Math.max(320, el.clientWidth * 0.75);
  }, []);

  const getSingleSetWidth = useCallback((): number => {
    return getCardStep() * sortedCases.length;
  }, [getCardStep, sortedCases.length]);

  // Position scroll cleanly at the start of the middle copy on mount / resize
  const recenterToMiddle = useCallback(() => {
    const el = trackRef.current;
    if (!el || !isLoopable) return;
    const setWidth = getSingleSetWidth();
    if (setWidth > 0) {
      el.scrollLeft = setWidth;
    }
  }, [getSingleSetWidth, isLoopable]);

  useEffect(() => {
    if (!isLoopable) return;
    // Wait a frame so card widths are measured accurately
    const raf = window.requestAnimationFrame(recenterToMiddle);

    const el = trackRef.current;
    if (!el) return () => window.cancelAnimationFrame(raf);

    const handleScroll = () => {
      const setWidth = getSingleSetWidth();
      if (setWidth <= 0) return;

      // Seamlessly wrap without visible jump when entering prefix or suffix zones
      if (el.scrollLeft < setWidth * 0.25) {
        el.scrollLeft += setWidth;
      } else if (el.scrollLeft >= setWidth * 1.75) {
        el.scrollLeft -= setWidth;
      }
    };

    const handleResize = () => {
      recenterToMiddle();
    };

    el.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);
    return () => {
      window.cancelAnimationFrame(raf);
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, [isLoopable, getSingleSetWidth, recenterToMiddle]);

  const scrollByCard = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;

    const step = getCardStep();
    if (isLoopable) {
      const setWidth = getSingleSetWidth();
      // Pre-adjust if user clicks rapidly near track edges so smooth scroll always has room
      if (direction === 'left' && el.scrollLeft < step * 1.5) {
        el.scrollLeft += setWidth;
      } else if (direction === 'right' && el.scrollLeft > setWidth * 2 - step * 1.5) {
        el.scrollLeft -= setWidth;
      }
    }

    el.scrollBy({
      left: direction === 'right' ? step : -step,
      behavior: 'smooth',
    });
  };

  return (
    <section id="case-studies" className="relative overflow-x-clip py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header + Infinite Nav Arrows */}
        <div className="mb-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold tracking-[0.16em] text-[#4CD7F6] uppercase">
                Proven Architectures
              </span>
              <span className="h-px w-8 bg-[#4CD7F6]/40" />
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-white sm:text-4xl">
              Battle-Tested Workflows That Drive Revenue
            </h2>
            <p className="mt-3 text-sm text-[#C7C4D7] sm:text-base">
              Explore production automation pipelines engineered for service brands, clinics, and
              B2B teams. Click any card to inspect the architecture and verified ROI.
            </p>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => scrollByCard('left')}
              disabled={!isLoopable}
              aria-label="Previous case study"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#181B25] text-[#DFE2EF] transition-all hover:border-[#4CD7F6]/50 hover:bg-[#262A34] hover:text-[#4CD7F6] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard('right')}
              disabled={!isLoopable}
              aria-label="Next case study"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#181B25] text-[#DFE2EF] transition-all hover:border-[#4CD7F6]/50 hover:bg-[#262A34] hover:text-[#4CD7F6] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Infinite Circular Carousel Viewport with Right-Edge Peek Blur/Fade Mask */}
        <div className="relative">
          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-[440px] animate-pulse rounded-2xl border border-white/[0.06] bg-[#181B25]"
                />
              ))}
            </div>
          ) : sortedCases.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#181B25] p-12 text-center text-[#C7C4D7]">
              No case studies published yet. Add your first case study in the Admin Panel.
            </div>
          ) : (
            <div
              ref={trackRef}
              className="no-scrollbar flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 pr-8"
            >
              {loopItems.map(({ item, renderKey }) => (
                <article
                  key={renderKey}
                  data-case-card
                  onClick={() => onSelectCase(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCase(item);
                    }
                  }}
                  className="group flex w-[85vw] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#C0C1FF]/12 bg-[#141824]/90 backdrop-blur-xl transition-all duration-300 hover:-translate-y-0.5 hover:border-[#4CD7F6]/45 hover:bg-[#181D2B] hover:shadow-[0_18px_48px_-16px_rgba(76,215,246,0.22)] focus:outline-none focus:ring-2 focus:ring-[#4CD7F6] sm:w-[62vw] md:w-[calc((100%-1.5rem)/2.18)] lg:w-[calc((100%-3rem)/3.22)]"
                >
                  {/* Top Meta Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-white/[0.05] px-5 pt-4 pb-3">
                    <span className="inline-flex shrink-0 whitespace-nowrap items-center rounded-md border border-[#4CD7F6]/25 bg-[#4CD7F6]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#4CD7F6]">
                      {item.category}
                    </span>
                    <span className="min-w-0 truncate font-mono text-[11px] text-[#908FA0]">
                      {item.tech_stack.slice(0, 2).join(' + ')}
                    </span>
                  </div>

                  {/* Cover Image / Dynamic JSON DAG Preview */}
                  <div className="px-5 pt-3">
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/[0.07] bg-[#0A0E17] transition-colors group-hover:border-[#4CD7F6]/30">
                      <CaseCoverImage
                        src={item.images[0]}
                        alt={item.title}
                        category={item.category}
                        techStack={item.tech_stack}
                        workflowGraph={item.workflowGraph}
                        className={
                          item.images[0]
                            ? 'transition-transform duration-500 group-hover:scale-[1.03]'
                            : ''
                        }
                      />
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-lg font-bold leading-snug text-white transition-colors group-hover:text-[#ACEDFF]">
                      {item.title}
                    </h3>

                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-[#C7C4D7]">
                      {item.short_summary}
                    </p>

                    {/* Bottom ROI Metric + View Results Pill */}
                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-4">
                      <div className="inline-flex min-w-0 items-center gap-1.5 rounded-lg border border-[#4EDEA3]/25 bg-[#00885D]/20 px-2 py-1 font-mono text-[11px] font-semibold text-[#4EDEA3]">
                        <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.key_metric}</span>
                      </div>

                      <span className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg border border-white/10 bg-[#262A34]/80 px-2.5 py-1.5 text-xs font-semibold text-[#DFE2EF] transition-all group-hover:border-[#4CD7F6]/40 group-hover:bg-[#4CD7F6]/15 group-hover:text-[#4CD7F6]">
                        View Results
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Soft right-edge obsidian gradient + blur fade mask for peeking 4th card */}
          {!loading && sortedCases.length >= 3 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 bottom-4 z-20 hidden w-28 bg-gradient-to-l from-[#0A0E17] via-[#0A0E17]/78 to-transparent backdrop-blur-[1.5px] lg:block"
            />
          )}
        </div>
      </div>
    </section>
  );
}
