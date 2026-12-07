import { useEffect } from 'react';
import Lenis from 'lenis';

declare global {
  interface Window {
    __andromedaLenis?: Lenis | null;
  }
}

export function scrollAppTo(target: number | string, immediate = false) {
  const lenis = window.__andromedaLenis;
  if (lenis) {
    lenis.scrollTo(target, {
      immediate,
      offset: typeof target === 'string' ? -96 : 0,
    });
    return;
  }
  if (typeof target === 'number') {
    window.scrollTo({ top: target, behavior: immediate ? 'instant' : 'smooth' });
  } else {
    const el = document.querySelector(target);
    el?.scrollIntoView({ behavior: immediate ? 'instant' : 'smooth', block: 'start' });
  }
}

export function SmoothScrollProvider() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });
    window.__andromedaLenis = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      window.__andromedaLenis = null;
      lenis.destroy();
    };
  }, []);

  return null;
}
