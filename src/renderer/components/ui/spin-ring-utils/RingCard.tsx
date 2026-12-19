import { useEffect, useState } from 'react';
import { motion, useReducedMotion, useTransform, type MotionValue } from 'motion/react';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { RingDetailKind, StudioDetailMark } from './StudioDetailMark';

export type { RingDetailKind };

export interface RingStudioItem {
  id: string;
  title: string;
  note: string;
  detail: RingDetailKind;
  icon: LucideIcon;
  lightTones: [string, string, string, string];
  darkTones: [string, string, string, string];
  light: { angle: number; glow: string };
  glow: string;
  isOpen?: boolean;
}

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='280' height='280'><filter id='g' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='1.15' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/><feComponentTransfer><feFuncR type='discrete' tableValues='0 0 1 1'/><feFuncG type='discrete' tableValues='0 0 1 1'/><feFuncB type='discrete' tableValues='0 0 1 1'/><feFuncA type='discrete' tableValues='0 1 0 1'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>"
)}")`;

const PATH = {
  x: [0, 0.56, 1.02, 1.36, 1.62, 1.78],
  z: [0, -0.28, -0.62, -1.0, -1.35, -1.6],
  turn: [0, 34, 56, 72, 82, 88],
  fade: [1, 1, 1, 0.97, 0.85, 0],
  stretch: [1, 1, 1, 1.06, 1.18, 1.3],
};

function along(points: number[], a: number) {
  const u = Math.max(0, Math.min(points.length - 1, a * 2));
  const i = Math.min(points.length - 2, Math.floor(u));
  const t = u - i;
  const p0 = points[Math.max(0, i - 1)];
  const p1 = points[i];
  const p2 = points[i + 1];
  const p3 = points[Math.min(points.length - 1, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export const wrapIndex = (v: number, n: number) => ((v % n) + n) % n;

export function useIsDarkClass() {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => {
      setDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function RingCard({
  item,
  index,
  count,
  ring,
  speed,
  width,
  height,
  isDark,
  onPick,
  isFront,
}: {
  item: RingStudioItem;
  index: number;
  count: number;
  ring: MotionValue<number>;
  speed: MotionValue<number>;
  width: number;
  height: number;
  isDark: boolean;
  onPick: () => void;
  isFront: boolean;
}) {
  const reduce = !!useReducedMotion();
  const offset = useTransform(ring, (r) => wrapIndex(index - r + count / 2, count) - count / 2);

  const transform = useTransform(offset, (q) => {
    const a = Math.abs(q);
    if (a < 0.002) return 'translate3d(0px, 0px, 0px)';
    const s = q < 0 ? -1 : 1;
    const x = Math.round(s * along(PATH.x, a) * width);
    const z = Math.round(along(PATH.z, a) * width);
    const turn = -s * along(PATH.turn, a);
    const stretch = along(PATH.stretch, a);
    return `translate3d(${x}px, 0px, ${z}px) rotateY(${turn.toFixed(2)}deg) scaleX(${stretch.toFixed(4)})`;
  });

  // With 4 cards, fade out cleanly by the wrap seam (q = ±2) so the back card never pops.
  const opacity = useTransform(offset, (q) => {
    const a = count <= 4 ? Math.min(2.5, Math.abs(q) * 1.25) : Math.abs(q);
    return Math.max(0, Math.min(1, along(PATH.fade, a)));
  });

  const filter = useTransform([offset, speed], ([q, v]: number[]) => {
    const absV = Math.abs(v);
    if (absV < 0.55) return 'none';
    const amount = Math.min(3.6, (absV - 0.55) * (0.25 + Math.abs(q)) * 0.9);
    return amount < 0.35 ? 'none' : `blur(${amount.toFixed(2)}px)`;
  });

  const [top, upper, lower, bottom] = isDark ? item.darkTones : item.lightTones;
  const Icon = item.icon;
  const mesh = isDark
    ? [
        `radial-gradient(125% 78% at 22% -12%, color-mix(in srgb, ${item.glow} 27%, transparent) 0%, color-mix(in srgb, ${item.glow} 8%, transparent) 42%, transparent 72%)`,
        `radial-gradient(85% 55% at 88% 108%, color-mix(in srgb, ${item.glow} 12%, transparent) 0%, transparent 65%)`,
        'linear-gradient(145deg, rgba(255,255,255,0.055) 0%, transparent 45%)',
        `linear-gradient(175deg, ${top} 0%, ${upper} 36%, ${lower} 72%, ${bottom} 100%)`,
      ].join(', ')
    : [
        item.light.glow,
        `linear-gradient(${item.light.angle}deg, ${top} 0%, ${upper} 34%, ${lower} 68%, ${bottom} 100%)`,
      ].join(', ');

  return (
    <motion.article
      onClick={onPick}
      aria-hidden={!isFront}
      className="group/rcard absolute left-0 top-0 overflow-hidden rounded-[20px] cursor-pointer antialiased"
      style={{
        width,
        height,
        marginLeft: -width / 2,
        marginTop: -height / 2,
        transform,
        opacity,
        filter,
        backgroundImage: mesh,
        color: isDark ? '#f5f5f7' : '#111827',
        boxShadow: isDark
          ? `0 24px 52px -14px rgba(0, 0, 0, 0.48), 0 0 0 1px color-mix(in srgb, ${item.glow} 16%, rgba(255,255,255,0.09)), inset 0 1px 0 rgba(255, 255, 255, 0.14)`
          : '0 20px 42px -16px rgba(15, 23, 42, 0.14)',
        backfaceVisibility: 'hidden',
      }}
    >
      {/* Razor-thin luminous specular top edge in Dark Mode */}
      {isDark && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-4 top-0 h-px"
          style={{
            background: `linear-gradient(90deg, transparent 0%, color-mix(in srgb, ${item.glow} 68%, white) 50%, transparent 100%)`,
            opacity: isFront ? 0.92 : 0.4,
          }}
        />
      )}

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: GRAIN,
          backgroundSize: '140px 140px',
          mixBlendMode: 'soft-light',
          opacity: isDark ? 0.03 : 0.22,
        }}
      />

      <div className="relative flex h-full flex-col p-[8.5%]">
        <div className="flex items-start justify-between gap-3">
          <h3
            className="font-semibold tracking-[-0.025em] leading-tight pt-0.5"
            style={{ fontSize: Math.max(18, Math.round(width * 0.092)) }}
          >
            {item.title}
          </h3>

          <span
            className="relative shrink-0 h-8 w-8 rounded-xl flex items-center justify-center"
            style={{
              backgroundColor: isDark
                ? `color-mix(in srgb, ${item.glow} 15%, rgba(255,255,255,0.05))`
                : 'rgba(15,23,42,0.05)',
              boxShadow: isDark
                ? `inset 0 1px 0 rgba(255,255,255,0.16), 0 0 0 1px color-mix(in srgb, ${item.glow} 22%, rgba(255,255,255,0.06))`
                : undefined,
              color: isDark ? `color-mix(in srgb, ${item.glow} 58%, white)` : undefined,
            }}
          >
            {item.isOpen && !reduce && (
              <motion.span
                aria-hidden
                className="absolute inset-0 rounded-xl"
                style={{
                  backgroundColor: isDark
                    ? `color-mix(in srgb, ${item.glow} 28%, transparent)`
                    : 'rgba(15,23,42,0.09)',
                }}
                animate={{ scale: [1, 1.32, 1], opacity: [0.65, 0, 0.65] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
            <Icon className="relative z-10 h-4 w-4 opacity-90" strokeWidth={1.75} aria-hidden />
          </span>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center">
          <StudioDetailMark
            kind={item.detail}
            play={isFront}
            isOpen={item.isOpen}
            isDark={isDark}
            accent={item.glow}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <p className="opacity-70 truncate" style={{ fontSize: Math.max(10.5, Math.round(width * 0.044)) }}>
            {item.note}
          </p>

          {isFront && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium shrink-0 transition-transform duration-200 group-hover/rcard:translate-x-0.5"
              style={{
                backgroundColor: isDark ? 'rgba(255,255,255,0.11)' : 'rgba(15,23,42,0.06)',
                boxShadow: isDark
                  ? 'inset 0 1px 0 rgba(255,255,255,0.18), 0 0 0 1px rgba(255,255,255,0.10)'
                  : undefined,
              }}
            >
              <span>{item.isOpen ? 'Switch' : 'Open'}</span>
              <ArrowUpRight className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>
    </motion.article>
  );
}
