'use client';

import { useEffect, useRef } from 'react';

/**
 * Lightweight winter atmosphere: canvas snowfall + subtle gliding Santa sleigh silhouette.
 * Respects prefers-reduced-motion and stays strictly pointer-events-none.
 */
export function WinterEffects({ density = 58, showSanta = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const flakes = Array.from({ length: density }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * 2.4,
      vy: 0.35 + Math.random() * 0.95,
      vx: -0.25 + Math.random() * 0.5,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.008 + Math.random() * 0.018,
      alpha: 0.22 + Math.random() * 0.55,
    }));

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.wobble += f.wobbleSpeed;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.wobble) * 0.35;

        if (f.y > height + 6) {
          f.y = -6;
          f.x = Math.random() * width;
        }
        if (f.x > width + 6) f.x = -6;
        if (f.x < -6) f.x = width + 6;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(226, 242, 255, ${f.alpha})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [density]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[1] overflow-hidden" aria-hidden="true">
      {/* Subtle frost aurora wash */}
      <div
        className="absolute inset-x-0 top-0 h-[420px] opacity-70"
        style={{
          background:
            'radial-gradient(60% 70% at 20% 0%, rgba(56, 189, 248, 0.12) 0%, transparent 70%), radial-gradient(50% 60% at 85% 5%, rgba(225, 29, 72, 0.08) 0%, transparent 70%), radial-gradient(45% 55% at 55% 0%, rgba(251, 191, 36, 0.05) 0%, transparent 70%)',
        }}
      />

      {/* Falling snow canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle Santa sleigh silhouette gliding across the upper sky */}
      {showSanta && (
        <div className="santa-sleigh-track absolute top-20 left-0 w-44 opacity-25">
          <svg viewBox="0 0 220 60" fill="none" className="w-full h-auto text-sky-100">
            {/* Reindeer 2 */}
            <g transform="translate(152,18)" fill="currentColor">
              <ellipse cx="18" cy="14" rx="10" ry="5" />
              <circle cx="28" cy="8" r="4" />
              <path d="M29 4l4-5M27 4l-2-5M11 18l-2 9M15 19l-1 8M22 18l2 9M25 18l3 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            {/* Reindeer 1 */}
            <g transform="translate(112,20)" fill="currentColor">
              <ellipse cx="18" cy="14" rx="10" ry="5" />
              <circle cx="28" cy="8" r="4" />
              <path d="M29 4l4-5M27 4l-2-5M11 18l-2 9M15 19l-1 8M22 18l2 9M25 18l3 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            {/* Reins */}
            <path d="M74 28 Q 96 34 118 30 M74 28 Q 112 36 158 28" stroke="currentColor" strokeWidth="1" opacity="0.7" />
            {/* Sleigh + Santa */}
            <g transform="translate(10,16)" fill="currentColor">
              <path d="M8 28 C14 34, 48 34, 58 26 L62 18 L54 18 L52 24 C46 28, 18 28, 12 22 Z" />
              <path d="M4 34 L62 34 C68 34, 70 29, 68 26" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              {/* Santa silhouette */}
              <circle cx="32" cy="10" r="6" />
              <path d="M26 7 L34 0 L38 7 Z" />
              <circle cx="34" cy="0" r="2" fill="#fca5a5" />
              <rect x="24" y="15" width="16" height="12" rx="4" />
              {/* Gift sack */}
              <circle cx="17" cy="19" r="7" opacity="0.9" />
            </g>
          </svg>
        </div>
      )}
    </div>
  );
}
