import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  animate,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useVelocity,
  type AnimationPlaybackControls,
} from 'motion/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  RingCard,
  RingStudioItem,
  useIsDarkClass,
  wrapIndex,
} from './spin-ring-utils/RingCard';
import { cn } from '@/lib/utils';

export type { RingStudioItem };

interface SpinRingStatsProps {
  items: RingStudioItem[];
  onActivateItem: (item: RingStudioItem) => void;
  ariaLabel?: string;
}

const SPIN = [0.08, 0.82, 0.17, 1] as const;

/**
 * 3D perspective studio ring adapted from 21st.dev's SpinRingStats.
 * Side cards rotate smoothly to the front when clicked; clicking the front card opens it.
 */
export function SpinRingStats({
  items,
  onActivateItem,
  ariaLabel = 'Solstice studios carousel',
}: SpinRingStatsProps) {
  const reduce = !!useReducedMotion();
  const isDark = useIsDarkClass();
  const n = items.length;
  const stageRef = useRef<HTMLDivElement>(null);
  const inView = useInView(stageRef, { amount: 0.3 });
  const ring = useMotionValue(0);
  const speed = useVelocity(ring);

  const [front, setFront] = useState(0);
  const [cardW, setCardW] = useState(256);
  const [held, setHeld] = useState(false);
  const run = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef({ on: false, x: 0, start: 0, moved: false });

  useMotionValueEvent(ring, 'change', (v) => {
    const i = wrapIndex(Math.round(v), n);
    setFront((f) => (f === i ? f : i));
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = () => {
      // Keep width an even integer so subpixel centering never blurs typography.
      const raw = Math.max(184, Math.min(268, el.clientWidth * 0.275));
      setCardW(Math.round(raw / 2) * 2);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const go = (to: number) => {
    run.current?.stop();
    if (reduce) {
      ring.set(to);
      return;
    }
    run.current = animate(ring, to, { duration: 1.35, ease: SPIN });
  };
  const step = (d: number) => go(Math.round(ring.get()) + d);

  useEffect(() => {
    if (reduce || !inView || held) return;
    const id = window.setInterval(() => go(Math.round(ring.get()) + 1), 4400);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, inView, held]);

  useEffect(() => () => run.current?.stop(), []);

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    run.current?.stop();
    drag.current = { on: true, x: e.clientX, start: ring.get(), moved: false };
    setHeld(true);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d.on) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 5 && !d.moved) {
      d.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Dragging works without pointer capture
      }
    }
    if (d.moved) ring.set(d.start - dx / (cardW * 1.1));
  };

  const onUp = () => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    setHeld(false);
    if (!d.moved) return;
    const throwTo = ring.get() + Math.max(-2, Math.min(2, ring.getVelocity() * 0.18));
    run.current?.stop();
    const target = Math.round(throwTo);
    run.current = reduce
      ? null
      : animate(ring, target, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] });
    if (reduce) ring.set(target);
  };

  const pickOrOpen = (i: number) => {
    if (drag.current.moved) return;
    if (i === front) {
      onActivateItem(items[i]);
      return;
    }
    const now = ring.get();
    let d = wrapIndex(i - Math.round(now), n);
    if (d > n / 2) d -= n;
    if (d !== 0) go(Math.round(now) + d);
  };

  const currentItem = items[front];
  // Even integer height for crisp rasterization
  const cardH = Math.round((cardW * 1.2) / 2) * 2;

  return (
    <section className="w-full">
      <style>{`
        .srs-btn {
          display: inline-grid;
          place-items: center;
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: rgba(15, 23, 42, 0.045);
          color: #334155;
          transition: background-color 220ms;
          cursor: pointer;
        }
        .dark .srs-btn {
          background: rgba(255, 255, 255, 0.07);
          color: #cbd5e1;
        }
        .srs-btn:hover { background: rgba(15, 23, 42, 0.09); }
        .dark .srs-btn:hover { background: rgba(255, 255, 255, 0.13); }
        .srs-track { display: grid; width: 15px; height: 15px; overflow: hidden; }
        .srs-btn .srs-a, .srs-btn .srs-b {
          grid-area: 1 / 1;
          transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .srs-btn .srs-b { transform: translateX(var(--from)); }
        .srs-btn:hover .srs-a { transform: translateX(var(--to)); }
        .srs-btn:hover .srs-b { transform: translateX(0); }
        @media (prefers-reduced-motion: reduce) {
          .srs-btn .srs-a, .srs-btn .srs-b { transition: none; }
        }
      `}</style>

      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carousel"
        aria-label={ariaLabel}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            step(1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            step(-1);
          } else if (e.key === 'Enter' && currentItem) {
            e.preventDefault();
            onActivateItem(currentItem);
          }
        }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse' && !drag.current.on) setHeld(false);
        }}
        className="relative w-full overflow-hidden cursor-grab select-none active:cursor-grabbing outline-none"
        style={{ height: cardH + 48, touchAction: 'pan-y', perspective: cardW * 3.5 }}
      >
        {[0, 1].map((k) => (
          <div
            key={k}
            aria-hidden
            className="pointer-events-none absolute left-1/2 h-16 w-[min(78%,720px)] -translate-x-1/2 transition-colors duration-1000"
            style={{
              top: k === 0 ? -4 : undefined,
              bottom: k === 1 ? -4 : undefined,
              color: currentItem?.glow,
              background:
                'radial-gradient(closest-side, color-mix(in srgb, currentColor 55%, transparent), transparent)',
              opacity: isDark ? 0.14 : 0.2,
            }}
          />
        ))}

        <div
          className="absolute left-1/2 top-1/2"
          style={{ transformStyle: 'preserve-3d', width: 0, height: 0 }}
        >
          {items.map((item, i) => (
            <RingCard
              key={item.id}
              item={item}
              index={i}
              count={n}
              ring={ring}
              speed={speed}
              width={cardW}
              height={cardH}
              isDark={isDark}
              onPick={() => pickOrOpen(i)}
              isFront={i === front}
            />
          ))}
        </div>
      </div>

      {/* Quiet indicator dots on left + sliding arrows on right */}
      <div className="mt-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 px-1" role="tablist" aria-label="Select studio">
          {items.map((item, idx) => {
            const active = idx === front;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={item.title}
                onClick={() => pickOrOpen(idx)}
                className={cn(
                  'h-1.5 rounded-full transition-all duration-300 cursor-pointer',
                  active
                    ? 'w-5 bg-slate-600/75 dark:bg-slate-200/85'
                    : 'w-1.5 bg-slate-300/80 dark:bg-white/[0.16] hover:bg-slate-400/80 dark:hover:bg-white/[0.32]'
                )}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            className="srs-btn"
            aria-label="Previous studio"
            onClick={() => step(-1)}
            style={{ '--to': '-140%', '--from': '140%' } as CSSProperties}
          >
            <span className="srs-track" aria-hidden>
              <ArrowLeft className="srs-a h-3.5 w-3.5" strokeWidth={1.8} />
              <ArrowLeft className="srs-b h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </button>
          <button
            type="button"
            className="srs-btn"
            aria-label="Next studio"
            onClick={() => step(1)}
            style={{ '--to': '140%', '--from': '-140%' } as CSSProperties}
          >
            <span className="srs-track" aria-hidden>
              <ArrowRight className="srs-a h-3.5 w-3.5" strokeWidth={1.8} />
              <ArrowRight className="srs-b h-3.5 w-3.5" strokeWidth={1.8} />
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}

export default SpinRingStats;
