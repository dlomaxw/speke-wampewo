'use client';

import { useEffect, useRef, useState } from 'react';
import HeroCarousel from './HeroCarousel';

/**
 * The hero: the property's own 25-second film, with the photographs behind it.
 *
 * Three things decide what a visitor actually gets:
 *
 *  1. Reduced motion. Anyone who has asked for less movement gets the
 *     photographs instead, never an autoplaying film.
 *  2. Bandwidth. Most guests reach this site on mobile data in Kampala, so the
 *     720p cut (5MB) is the default and the 1080p cut is only fetched on a wide
 *     screen over a connection that reports itself as fast. Save-Data always
 *     wins: it gets the still.
 *  3. Whether playback is actually allowed. If `play()` is refused we fall back
 *     to the photographs rather than leaving a dead black rectangle.
 *
 * The film has no audio track — it was stripped in encoding — so there is no
 * sound control to offer. It does loop, so WCAG 2.2.2 requires a way to stop
 * it, which is the pause button.
 */

const SRC_720 = '/media/video/wampewo-hero-720.mp4';
const SRC_1080 = '/media/video/wampewo-hero-1080.mp4';
const POSTER = '/media/video/wampewo-hero-poster.jpg';

type Mode = 'deciding' | 'video' | 'stills';

interface Connection {
  saveData?: boolean;
  effectiveType?: string;
}

function chooseSource(): string {
  if (typeof window === 'undefined') return SRC_720;
  const c = (navigator as Navigator & { connection?: Connection }).connection;
  const wide = window.matchMedia('(min-width: 1280px)').matches;
  const fast = !c?.effectiveType || c.effectiveType === '4g';
  return wide && fast ? SRC_1080 : SRC_720;
}

export default function HeroVideo() {
  // Starts undecided so the server and the first client render agree; the
  // decision needs APIs that only exist in the browser.
  const [mode, setMode] = useState<Mode>('deciding');
  const [playing, setPlaying] = useState(true);
  const [src, setSrc] = useState(SRC_720);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const c = (navigator as Navigator & { connection?: Connection }).connection;

    if (calm.matches || c?.saveData) {
      setMode('stills');
      return;
    }
    setSrc(chooseSource());
    setMode('video');

    // Honour a change of mind without a reload.
    const onChange = () => setMode(calm.matches ? 'stills' : 'video');
    calm.addEventListener('change', onChange);
    return () => calm.removeEventListener('change', onChange);
  }, []);

  // Nothing is gained by decoding frames the visitor cannot see.
  useEffect(() => {
    if (mode !== 'video') return;
    const el = videoRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && playing) void el.play().catch(() => setMode('stills'));
        else el.pause();
      },
      { threshold: 0.1 },
    );
    io.observe(el);

    const onVisibility = () => {
      if (document.hidden) el.pause();
      else if (playing) void el.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [mode, playing]);

  function toggle() {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().then(() => setPlaying(true)).catch(() => setMode('stills'));
    } else {
      el.pause();
      setPlaying(false);
    }
  }

  // Before the decision, and whenever the film is not the right answer, the
  // photographs carry the hero exactly as they did before.
  if (mode !== 'video') return <HeroCarousel />;

  return (
    <div className="absolute inset-0 z-0">
      <video
        ref={videoRef}
        className="h-full w-full object-cover brightness-[.85]"
        poster={POSTER}
        muted
        loop
        playsInline
        autoPlay
        preload="metadata"
        aria-label="A short film of Speke Apartments Wampewo: the reception, the lounge, an apartment, Calabash Spa and Salon, and the building from the air."
        onError={() => setMode('stills')}
      >
        <source src={src} type="video/mp4" />
      </video>

      {/* WCAG 2.2.2: the film loops, so there has to be a way to stop it. */}
      {/* Icon only on a phone: the hero is 211px tall there and a labelled
          pill sits across the film's own titles. The accessible name stays. */}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={!playing}
        aria-label={playing ? 'Pause film' : 'Play film'}
        className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5 z-20 flex items-center gap-2 rounded-pill bg-brand-espresso/55 p-2 sm:px-3.5 sm:py-2 text-xs font-medium text-ink-on-scrim backdrop-blur-sm transition-colors hover:bg-brand-espresso/75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5" fill="currentColor">
          {playing ? (
            <path d="M8 5.5h3v13H8zM13 5.5h3v13h-3z" />
          ) : (
            <path d="M8.4 5.9a.9.9 0 0 1 1.37-.77l8.1 5.3a.9.9 0 0 1 0 1.5l-8.1 5.3a.9.9 0 0 1-1.37-.76V5.9Z" />
          )}
        </svg>
        <span className="hidden sm:inline">{playing ? 'Pause film' : 'Play film'}</span>
      </button>
    </div>
  );
}
