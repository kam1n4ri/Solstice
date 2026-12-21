import { motion, useReducedMotion } from 'motion/react';

export type RingDetailKind = 'docs' | 'pdf' | 'whiteboard' | 'photo' | 'toolbox';

/**
 * Animated vector studio artwork drawn when a studio card reaches the front.
 * When `isOpen` is true, it plays a calm continuous living animation instead of resting static.
 */
export function StudioDetailMark({
  kind,
  play,
  isOpen = false,
  isDark,
  accent = '#93c5fd',
}: {
  kind: RingDetailKind;
  play: boolean;
  isOpen?: boolean;
  isDark: boolean;
  accent?: string;
}) {
  const reduce = !!useReducedMotion();
  const on = play || reduce;
  const live = isOpen && !reduce;
  const ease = [0.22, 1, 0.36, 1] as const;

  const t = (delay: number, duration = 0.5) =>
    reduce ? { duration: 0 } : { duration, ease, delay: on ? delay : 0 };

  const faint = isDark ? 'rgba(255,255,255,0.11)' : 'rgba(15,23,42,0.10)';
  const ink = isDark ? `color-mix(in srgb, ${accent} 30%, #e4e4ec)` : 'rgba(20,25,35,0.75)';
  const common = {
    className: 'h-20 w-[76%] overflow-visible',
    viewBox: '0 0 160 64',
    'aria-hidden': true,
  } as const;

  if (kind === 'docs') {
    const widths = [110, 140, 124, 96];
    return (
      <svg {...common}>
        {widths.map((w, i) => (
          <g key={i}>
            <rect x={10} y={10 + i * 13} width={w} height={5} rx={2.5} fill={faint} />
            <motion.rect
              x={10}
              y={10 + i * 13}
              width={w}
              height={5}
              rx={2.5}
              fill={ink}
              initial={false}
              animate={
                live
                  ? { scaleX: [1, 0.72, 1], opacity: [0.78, 0.38, 0.78] }
                  : { scaleX: on ? 1 : 0, opacity: on ? 0.72 : 0 }
              }
              style={{ transformOrigin: `10px ${12.5 + i * 13}px` }}
              transition={
                live
                  ? {
                      duration: 2.6,
                      repeat: Infinity,
                      ease: 'easeInOut',
                      delay: i * 0.22,
                    }
                  : t(0.2 + i * 0.08, 0.45)
              }
            />
          </g>
        ))}
      </svg>
    );
  }

  if (kind === 'pdf') {
    return (
      <svg {...common}>
        {Array.from({ length: 14 }, (_, i) => (
          <g key={i}>
            <rect x={14 + i * 9.5} y={18} width={6} height={28} rx={2} fill={faint} />
            {i < 10 && (
              <motion.rect
                x={14 + i * 9.5}
                y={18}
                width={6}
                height={28}
                rx={2}
                fill={ink}
                initial={false}
                animate={
                  live
                    ? { opacity: [0.35, 0.85, 0.35], scaleY: [0.86, 1.06, 0.86] }
                    : { opacity: on ? 0.78 : 0, scaleY: 1 }
                }
                style={{ transformOrigin: `${17 + i * 9.5}px 32px` }}
                transition={
                  live
                    ? {
                        duration: 2.2,
                        repeat: Infinity,
                        ease: 'easeInOut',
                        delay: i * 0.11,
                      }
                    : t(0.2 + i * 0.045, 0.3)
                }
              />
            )}
          </g>
        ))}
      </svg>
    );
  }

  if (kind === 'whiteboard') {
    return (
      <svg {...common}>
        <rect x={12} y={12} width={44} height={24} rx={6} fill="none" stroke={faint} strokeWidth={2.5} />
        <circle cx={126} cy={40} r={16} fill="none" stroke={faint} strokeWidth={2.5} />
        <path d="M58 24 C86 24, 82 40, 108 40" fill="none" stroke={faint} strokeWidth={2.5} />
        <motion.path
          d="M58 24 C86 24, 82 40, 108 40"
          fill="none"
          stroke={ink}
          strokeWidth={2.6}
          strokeLinecap="round"
          initial={false}
          animate={
            live
              ? { pathLength: [0.2, 1, 0.2], opacity: [0.45, 1, 0.45] }
              : { pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }
          }
          transition={
            live
              ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
              : t(0.28, 0.9)
          }
        />
        <motion.circle
          cx={108}
          cy={40}
          r={3.5}
          fill={ink}
          initial={false}
          animate={live ? { scale: [0.85, 1.35, 0.85], opacity: [0.6, 1, 0.6] } : { scale: on ? 1 : 0 }}
          style={{ transformOrigin: '108px 40px' }}
          transition={
            live
              ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
              : t(1.05, 0.3)
          }
        />
      </svg>
    );
  }

  if (kind === 'photo') {
    // Clean geometric crop-frame + tone curve studio mark (zero sparkle/star slop)
    return (
      <svg {...common}>
        <rect x={22} y={10} width={116} height={44} rx={6} fill="none" stroke={faint} strokeWidth={2.2} />
        <line x1={61} y1={10} x2={61} y2={54} stroke={faint} strokeWidth={1.2} />
        <line x1={99} y1={10} x2={99} y2={54} stroke={faint} strokeWidth={1.2} />
        <motion.path
          d="M26 48 C58 46, 86 20, 134 14"
          fill="none"
          stroke={ink}
          strokeWidth={2.6}
          strokeLinecap="round"
          initial={false}
          animate={
            live
              ? { pathLength: [0.35, 1, 0.35], opacity: [0.45, 0.95, 0.45] }
              : { pathLength: on ? 1 : 0, opacity: on ? 0.9 : 0 }
          }
          transition={
            live
              ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
              : t(0.24, 0.8)
          }
        />
        <motion.circle
          cx={80}
          cy={31}
          r={3.5}
          fill={ink}
          initial={false}
          animate={live ? { scale: [0.85, 1.25, 0.85] } : { scale: on ? 1 : 0 }}
          style={{ transformOrigin: '80px 31px' }}
          transition={live ? { duration: 2.8, repeat: Infinity, ease: 'easeInOut' } : t(0.6, 0.3)}
        />
      </svg>
    );
  }

  // Toolbox grid mark
  const tiles: [number, number, number, number][] = [
    [26, 10, 48, 20],
    [84, 10, 50, 20],
    [26, 36, 30, 18],
    [64, 36, 70, 18],
  ];
  return (
    <svg {...common}>
      {tiles.map(([x, y, w, h], i) => (
        <g key={i}>
          <rect x={x} y={y} width={w} height={h} rx={5} fill={faint} />
          <motion.rect
            x={x + 6}
            y={y + h / 2 - 2.5}
            width={Math.max(12, w - 18)}
            height={5}
            rx={2.5}
            fill={ink}
            initial={false}
            animate={
              live
                ? { scaleX: [0.65, 1, 0.65], opacity: [0.4, 0.85, 0.4] }
                : { scaleX: on ? 1 : 0, opacity: on ? 0.75 : 0 }
            }
            style={{ transformOrigin: `${x + 6}px ${y + h / 2}px` }}
            transition={
              live
                ? { duration: 2.5, repeat: Infinity, ease: 'easeInOut', delay: i * 0.2 }
                : t(0.18 + i * 0.08, 0.42)
            }
          />
        </g>
      ))}
    </svg>
  );
}
