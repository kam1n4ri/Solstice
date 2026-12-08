import { useLayoutEffect, useRef } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
  type Variants,
} from 'motion/react';
import { CircleAlert, TriangleAlert } from 'lucide-react';
import { motionTokens } from './motion-tokens';
import { Swap, fade, physical } from './UsageMeterTicker';
import styles from './usage-meter.module.css';

const { spring, duration, ease, blur } = motionTokens;
const fit = physical(spring.morph, 0.01);
export const METER_GAP = 2;

export type UsageStatus = 'ok' | 'near' | 'over';

export const badgeIconPop: Variants = {
  hidden: {
    opacity: 0,
    y: 0,
    scale: 0.6,
    filter: `blur(${blur.subtle + 1}px)`,
  },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: {
      ...spring.snappy,
      opacity: { duration: duration.fast, ease: [...ease.enter] },
      filter: { duration: duration.fast, ease: [...ease.enter] },
    },
  },
  gone: {
    opacity: 0,
    y: 0,
    scale: 0.6,
    filter: `blur(${blur.subtle + 1}px)`,
    transition: { duration: duration.instant, ease: [...ease.standard] },
  },
};

export function StatusBadge({
  status,
  text,
  reduced,
}: {
  status: UsageStatus;
  text: string;
  reduced: boolean;
}) {
  const inner = useRef<HTMLSpanElement>(null);
  const width = useMotionValue<number | 'auto'>('auto');

  useLayoutEffect(() => {
    const node = inner.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    let measured = false;
    const observer = new ResizeObserver(() => {
      const next = node.offsetWidth;
      if (measured && !reduced) animate(width, next, fit);
      else width.jump(next);
      measured = next > 0;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced, width]);

  const Icon = status === 'over' ? TriangleAlert : CircleAlert;
  return (
    <motion.span className={styles.badge} data-status={status} style={{ width }}>
      <span ref={inner} className={styles.badgeInner}>
        <AnimatePresence mode="popLayout" initial={false}>
          {status !== 'ok' && (
            <motion.span
              key={status}
              className={styles.badgeIcon}
              variants={reduced ? fade : badgeIconPop}
              initial="hidden"
              animate="shown"
              exit="gone"
            >
              <Icon size={14} strokeWidth={2} aria-hidden="true" />
            </motion.span>
          )}
        </AnimatePresence>
        <Swap text={text} reduced={reduced} />
      </span>
    </motion.span>
  );
}

export function MeterSegment({
  index,
  amounts,
  span,
  width,
  highlight,
}: {
  index: number;
  amounts: MotionValue<number>[];
  span: MotionValue<number>;
  width: MotionValue<number>;
  highlight: 'on' | 'off' | undefined;
}) {
  const x = useTransform(() => {
    let start = 0;
    for (let at = 0; at < index; at++) start += amounts[at].get();
    return (start / span.get()) * width.get();
  });
  const scaleX = useTransform(() => {
    const w = width.get();
    if (!w) return 0;
    const size = (amounts[index].get() / span.get()) * w;
    const rest = w - x.get() - size;
    return Math.max(0, size - Math.min(METER_GAP, size, Math.max(0, rest))) / w;
  });

  return (
    <motion.span
      className={styles.segment}
      data-index={index}
      data-highlight={highlight}
      style={{ x, scaleX, originX: 0 }}
    />
  );
}
