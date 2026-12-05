'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Horizontal card slider. Scroll-snap does the work, so native momentum,
 * trackpad and keyboard scrolling all keep working; the arrows are an extra
 * for pointer users and are hidden when everything already fits.
 */
export default function CardSlider({
  children,
  count,
  perView = 3,
  hint = 'Swipe for more',
  autoPlay = false,
  intervalMs = 4500,
}: {
  children: ReactNode;
  /** Number of cards, used to decide whether the controls are needed. */
  count: number;
  perView?: number;
  hint?: string;
  /** Advance on its own. Off by default; the apartment rail stays manual. */
  autoPlay?: boolean;
  intervalMs?: number;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(autoPlay);
  const [hovered, setHovered] = useState(false);

  const scrollByCard = useCallback((direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.firstElementChild as HTMLElement | null;
    const gap = 32; // gap-8
    const step = card ? card.offsetWidth + gap : track.clientWidth;

    // At the end, wrap to the start rather than sitting against the edge.
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;
    if (direction === 1 && atEnd) {
      track.scrollTo({ left: 0, behavior: 'smooth' });
      return;
    }
    track.scrollBy({ left: step * direction, behavior: 'smooth' });
  }, []);

  const overflows = count > perView;

  /**
   * Auto-advance.
   *
   * Stops for anyone who has asked for reduced motion, while the pointer is
   * over the track or focus is inside it, and while the tab is hidden —
   * advancing a carousel somebody is reading, or one nobody can see, is just
   * noise. WCAG 2.2.2 also requires a way to stop it, which is the button.
   */
  useEffect(() => {
    if (!autoPlay || !overflows || !playing) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (hovered) return;

    const id = setInterval(() => {
      if (!document.hidden) scrollByCard(1);
    }, intervalMs);
    return () => clearInterval(id);
  }, [autoPlay, overflows, playing, hovered, intervalMs, scrollByCard]);

  return (
    <div
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={() => setHovered(false)}
    >
      <div
        ref={trackRef}
        className="flex gap-8 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>

      {overflows && (
        <>
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            aria-label="Previous"
            className="hidden lg:flex absolute top-1/2 -translate-y-1/2 -left-6 w-11 h-11 items-center justify-center rounded-pill bg-surface-raised border border-brand-antique/50 text-brand-bronze-ink shadow-md hover:bg-brand-bronze-deep hover:text-ink-inverse hover:border-brand-bronze-deep transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            aria-label="Next"
            className="hidden lg:flex absolute top-1/2 -translate-y-1/2 -right-6 w-11 h-11 items-center justify-center rounded-pill bg-surface-raised border border-brand-antique/50 text-brand-bronze-ink shadow-md hover:bg-brand-bronze-deep hover:text-ink-inverse hover:border-brand-bronze-deep transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <p className="mt-4 text-center text-[11px] text-ink-muted lg:hidden">{hint}</p>
        </>
      )}

      {autoPlay && overflows && (
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-pressed={!playing}
          className="mt-3 inline-flex items-center gap-2 rounded-pill border border-hairline px-3 py-1.5 text-[11px] font-semibold text-ink-secondary hover:border-brand-antique transition-colors"
        >
          <svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true">
            {playing ? <path d="M8 5.5h3v13H8zM13 5.5h3v13h-3z" /> : <path d="M8.4 5.9a.9.9 0 0 1 1.37-.77l8.1 5.3a.9.9 0 0 1 0 1.5l-8.1 5.3a.9.9 0 0 1-1.37-.76V5.9Z" />}
          </svg>
          {playing ? 'Pause' : 'Play'}
        </button>
      )}
    </div>
  );
}
