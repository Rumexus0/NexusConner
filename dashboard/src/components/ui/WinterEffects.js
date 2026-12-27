'use client';

import { useEffect, useRef } from 'react';

/**
 * Visible, click-through winter overlay:
 * - Soft twinkling stars
 * - Parallax glowing snowflakes (60fps canvas)
 * - Clearly visible Santa sleigh with glowing Rudolph nose + gold trail
 */
export function WinterEffects({ density = 85, showSanta = true }) {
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
      r: 1.4 + Math.random() * 3.2,
      vy: 0.45 + Math.random() * 1.35,
      vx: -0.3 + Math.random() * 0.6,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.01 + Math.random() * 0.022,
      alpha: 0.42 + Math.random() * 0.52,
    }));

    const stars = Array.from({ length: 42 }, () => ({
      x: Math.random() * width,
      y: Math.random() * (height * 0.55),
      r: 0.8 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.025,
    }));

    const tick = () => {
      ctx.clearRect(0, 0, width, height);

      // Twinkling stars in upper sky
      for (const s of stars) {
        s.phase += s.speed;
        const a = 0.25 + (Math.sin(s.phase) * 0.5 + 0.5) * 0.65;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 248, 220, ${a})`;
        ctx.fill();
      }

      // Soft glowing snowflakes
      for (const f of flakes) {
        f.wobble += f.wobbleSpeed;
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.wobble) * 0.45;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = Math.random() * width;
        }
        if (f.x > width + 8) f.x = -8;
        if (f.x < -8) f.x = width + 8;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(235, 246, 255, ${f.alpha})`;
        ctx.shadowColor = 'rgba(186, 230, 253, 0.75)';
        ctx.shadowBlur = f.r > 3 ? 6 : 2;
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [density]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[25] overflow-hidden" aria-hidden="true">
      {/* Visible Northern Lights / Holiday Aurora glow */}
      <div
        className="absolute inset-x-0 top-0 h-[440px]"
        style={{
          background:
            'radial-gradient(55% 65% at 15% 5%, rgba(56, 189, 248, 0.18) 0%, transparent 70%), radial-gradient(45% 55% at 85% 8%, rgba(225, 29, 72, 0.15) 0%, transparent 70%), radial-gradient(40% 50% at 50% 0%, rgba(251, 191, 36, 0.10) 0%, transparent 70%)',
        }}
      />

      {/* Snow & stars canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Clearly visible Santa sleigh gliding across upper sky */}
      {showSanta && (
        <div className="santa-sleigh-track absolute top-[76px] left-0 w-60">
          <div className="relative">
            {/* Golden stardust trail */}
            <div
              className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-24 h-[3px] w-28 rounded-full"
              style={{
                background: 'linear-gradient(90deg, transparent 0%, rgba(251, 191, 36, 0.55) 75%, rgba(255, 255, 255, 0.9) 100%)',
                filter: 'blur(1px)',
              }}
            />
            <svg
              viewBox="0 0 240 64"
              fill="none"
              className="w-full h-auto drop-shadow-[0_0_12px_rgba(255,255,255,0.45)]"
            >
              {/* Reindeer 2 (Rudolph with glowing red nose!) */}
              <g transform="translate(166,18)" fill="#f8fafc">
                <ellipse cx="18" cy="15" rx="11" ry="5.5" />
                <circle cx="30" cy="8" r="4.5" />
                <circle cx="35.5" cy="9" r="2.6" fill="#ff2d55" />
                <circle cx="35.5" cy="9" r="5" fill="#ff2d55" opacity="0.35" />
                <path d="M30 4l5-6M28 4l-2-6M10 19l-2 10M15 20l-1 9M22 19l2 10M26 19l3 9" stroke="#f8fafc" strokeWidth="1.9" strokeLinecap="round" />
              </g>
              {/* Reindeer 1 */}
              <g transform="translate(120,20)" fill="#f8fafc">
                <ellipse cx="18" cy="15" rx="11" ry="5.5" />
                <circle cx="30" cy="8" r="4.5" />
                <path d="M30 4l5-6M28 4l-2-6M10 19l-2 10M15 20l-1 9M22 19l2 10M26 19l3 9" stroke="#f8fafc" strokeWidth="1.9" strokeLinecap="round" />
              </g>
              {/* Reins */}
              <path d="M78 29 Q 102 35 128 31 M78 29 Q 120 38 174 29" stroke="#fbbf24" strokeWidth="1.3" opacity="0.85" />
              {/* Sleigh + Santa */}
              <g transform="translate(8,14)">
                {/* Sleigh body */}
                <path d="M10 30 C16 37, 54 37, 65 28 L70 19 L61 19 L58 26 C52 30, 20 30, 14 23 Z" fill="#e11d48" />
                {/* Gold runner */}
                <path d="M4 38 L66 38 C73 38, 76 32, 73 28" stroke="#fbbf24" strokeWidth="2.8" strokeLinecap="round" fill="none" />
                {/* Gift sack */}
                <circle cx="20" cy="20" r="8" fill="#d97706" />
                {/* Santa */}
                <circle cx="36" cy="11" r="6" fill="#fde68a" />
                <rect x="28" y="16" width="16" height="13" rx="4" fill="#e11d48" />
                {/* Santa hat */}
                <path d="M29 8 L37 0 L43 8 Z" fill="#e11d48" />
                <rect x="28" y="7" width="16" height="3" rx="1.5" fill="#f8fafc" />
                <circle cx="37" cy="0" r="2.2" fill="#f8fafc" />
              </g>
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
