import { useEffect, useRef } from 'react';
import { Flame, Sparkles, Trophy, X } from 'lucide-react';

export interface ConfettiEvent {
  id: number;
  kind: 'daily_complete' | 'milestone' | 'milestone_and_daily';
  title: string;
  subtitle: string;
}

interface ConfettiBurstProps {
  event: ConfettiEvent | null;
  onDismiss: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  angle: number;
  spin: number;
  color: string;
  alpha: number;
  shape: 'rect' | 'circle';
}

const CONFETTI_COLORS = [
  '#6F9E3C', // Olive Leaf Green
  '#93C552', // Fresh Sprout
  '#E6A23C', // Warm Amber
  '#2D9CDB', // Hydration Aqua
  '#EF6C57', // Coral Berry
  '#FCD34D', // Citrus Sun
];

export function ConfettiBurst({ event, onDismiss }: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!event) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [event, onDismiss]);

  useEffect(() => {
    if (!event) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.scale(dpr, dpr);

    const count = event.kind === 'daily_complete' ? 96 : 128;
    const origins = [
      { x: width * 0.25, y: height * 0.35 },
      { x: width * 0.5, y: height * 0.28 },
      { x: width * 0.75, y: height * 0.35 },
    ];

    const particles: Particle[] = Array.from({ length: count }, (_, idx) => {
      const origin = origins[idx % origins.length];
      const spreadAngle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 4.5 + Math.random() * 8.5;
      return {
        x: origin.x + (Math.random() - 0.5) * 40,
        y: origin.y + (Math.random() - 0.5) * 24,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed - Math.random() * 2,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 7,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.24,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        alpha: 1,
        shape: idx % 4 === 0 ? 'circle' : 'rect',
      };
    });

    let rafId = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      let alive = false;
      for (const p of particles) {
        p.vy += 0.24; // gravity
        p.vx *= 0.988; // air drag
        p.x += p.vx + Math.sin(elapsed * 0.008 + p.angle) * 0.35;
        p.y += p.vy;
        p.angle += p.spin;
        if (elapsed > 1700) {
          p.alpha = Math.max(0, 1 - (elapsed - 1700) / 950);
        }
        if (p.alpha > 0.02 && p.y < height + 40) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = p.color;
          if (p.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          }
          ctx.restore();
        }
      }

      if (alive && elapsed < 2800) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [event]);

  if (!event) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="confetti-canvas"
        className="fixed inset-0 z-[70] pointer-events-none w-full h-full"
      />
      <div
        role="status"
        aria-live="polite"
        data-testid="confetti-celebration-banner"
        className="fixed top-5 left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-2rem)] max-w-md pointer-events-auto"
      >
        <div className="rounded-2xl p-4 bg-gradient-to-r from-[#233218] via-[#1C2119] to-[#171B15] border border-[#93C552]/60 shadow-[0_20px_50px_rgba(24,28,20,0.42)] text-white flex items-center gap-3.5">
          <span className="w-11 h-11 rounded-2xl bg-[#6F9E3C] flex items-center justify-center shrink-0 shadow-md">
            {event.kind === 'daily_complete' ? (
              <Sparkles className="w-5 h-5 text-white" aria-hidden="true" />
            ) : event.kind === 'milestone' ? (
              <Flame className="w-5 h-5 text-[#FCD34D]" aria-hidden="true" />
            ) : (
              <Trophy className="w-5 h-5 text-[#FCD34D]" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-snug">{event.title}</p>
            <p className="text-xs text-[#CBD5C2] mt-0.5">{event.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss celebration"
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </>
  );
}
