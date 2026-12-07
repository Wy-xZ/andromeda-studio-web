import { useEffect, useRef } from 'react';

/**
 * Persistent Reactive Halftone Backdrop
 * Stays active under a resting cursor (never fades away while hovered),
 * smoothly pulls nearby dots toward the pointer (magnetic position shift),
 * scales and illuminates them with a subtle liquid pulse + click ripple.
 */
export function HalftoneBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SPACING = 24;
    const RADIUS_INFLUENCE = 245;

    let width = 0;
    let height = 0;
    let pointerActive = false;

    const target = { x: -999, y: -999 };
    const pointer = { x: -999, y: -999 };
    let ripple = { x: -999, y: -999, radius: 0, alpha: 0 };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMove = (e: PointerEvent) => {
      pointerActive = true;
      target.x = e.clientX;
      target.y = e.clientY;
      if (pointer.x < -500) {
        pointer.x = target.x;
        pointer.y = target.y;
      }
    };

    const onLeave = () => {
      pointerActive = false;
    };

    const onDown = (e: PointerEvent) => {
      if (reduced) return;
      ripple = { x: e.clientX, y: e.clientY, radius: 10, alpha: 0.72 };
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown, { passive: true });

    let raf = 0;
    let presence = 0;

    const draw = (now: number) => {
      const time = now * 0.001;

      // Smooth presence fade only when pointer leaves the window
      presence += ((pointerActive ? 1 : 0) - presence) * 0.1;

      if (pointerActive) {
        pointer.x += (target.x - pointer.x) * 0.15;
        pointer.y += (target.y - pointer.y) * 0.15;
      }

      if (ripple.alpha > 0.01) {
        ripple.radius += 10.5;
        ripple.alpha *= 0.92;
      } else {
        ripple.alpha = 0;
      }

      ctx.clearRect(0, 0, width, height);

      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;

      for (let row = 0; row < rows; row++) {
        const yBase = row * SPACING;
        for (let col = 0; col < cols; col++) {
          const xBase = col * SPACING;

          let x = xBase;
          let y = yBase;
          let r = 0.78;
          let alpha = 0.075;
          let violetMix = 0;

          if (!reduced && presence > 0.01) {
            const dx = pointer.x - xBase;
            const dy = pointer.y - yBase;
            const distSq = dx * dx + dy * dy;

            if (distSq < RADIUS_INFLUENCE * RADIUS_INFLUENCE) {
              const dist = Math.sqrt(distSq);
              const t = 1 - dist / RADIUS_INFLUENCE;
              const smooth = t * t * (3 - 2 * t) * presence;

              // Subtle living liquid ripple around the pointer
              const liquidWave = Math.sin(time * 2.6 - dist * 0.036) * 0.14 * smooth;

              // Magnetic position pull toward cursor (bell profile avoids collapsing into center)
              const pullFactor = smooth * (1 - t * 0.45) * 0.24;
              x += dx * pullFactor;
              y += dy * pullFactor;

              // Scale & opacity response
              r += smooth * 2.65 + liquidWave * 1.4;
              alpha += smooth * 0.36 + Math.max(0, liquidWave) * 0.12;
              violetMix = Math.min(1, smooth);
            }
          }

          // Click concentric ripple
          if (ripple.alpha > 0.02) {
            const rdx = xBase - ripple.x;
            const rdy = yBase - ripple.y;
            const rDist = Math.sqrt(rdx * rdx + rdy * rdy);
            const ringDiff = Math.abs(rDist - ripple.radius);
            if (ringDiff < 42) {
              const wave = (1 - ringDiff / 42) * ripple.alpha;
              if (rDist > 1) {
                x += (rdx / rDist) * wave * 4.5;
                y += (rdy / rDist) * wave * 4.5;
              }
              r += wave * 1.85;
              alpha += wave * 0.28;
              violetMix = Math.max(violetMix, wave);
            }
          }

          const red = Math.round(182 - violetMix * 20);
          const green = Math.round(188 - violetMix * 20);
          const blue = Math.round(206 + violetMix * 49);

          ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${Math.min(0.65, alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, Math.max(0.4, r), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
