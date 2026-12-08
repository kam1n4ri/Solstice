import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  motionValue,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from 'motion/react';
import { TriangleAlert } from 'lucide-react';
import { motionTokens } from '@/components/ui/usage-meter-utils/motion-tokens';
import { Swap, Ticker, fade, physical, soon } from '@/components/ui/usage-meter-utils/UsageMeterTicker';
import {
  METER_GAP,
  MeterSegment,
  StatusBadge,
  badgeIconPop,
  type UsageStatus,
} from '@/components/ui/usage-meter-utils/UsageMeterPrimitives';
import styles from '@/components/ui/usage-meter-utils/usage-meter.module.css';

export interface UsageMeterSegment {
  /** Stable identity. Keep it the same while the value changes, so the segment re-flows instead of being replaced. */
  id: string;
  label: string;
  value: number;
}

export interface UsageMeterProps {
  /** What is measured, such as "Workspace storage". */
  label: string;
  /** Used amounts in display order. */
  segments: UsageMeterSegment[];
  /** Plan or total allowance in the same unit as the segments. */
  limit: number;
  unit?: string;
  /** Digits after the decimal point. */
  decimals?: number;
  freeLabel?: string;
  overLabel?: string;
  /** Share of the limit at which the meter warns that it is almost full. */
  warnAt?: number;
  /** Set false for local disk breakdowns without a fixed quota limit. */
  showFreeSegment?: boolean;
  /** Optional custom status badge text and header/footer slots. */
  badgeLabel?: string;
  totalCaption?: string;
  headerAction?: ReactNode;
  footer?: ReactNode;
}

const { spring, duration, ease } = motionTokens;
const settle = physical(spring.smooth);
const reveal = physical({ visualDuration: duration.considered + 0.1, bounce: 0 });
const subscribeNothing = () => () => {};

function useReducedMotionSafe() {
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  );
  return { reduced: !!useReducedMotion() && hydrated, hydrated };
}

export function UsageMeter({
  label,
  segments,
  limit,
  unit = '',
  decimals = 1,
  freeLabel = 'Free',
  overLabel = 'Over limit',
  warnAt = 0.9,
  showFreeSegment = true,
  badgeLabel,
  totalCaption,
  headerAction,
  footer,
}: UsageMeterProps) {
  const { reduced, hydrated } = useReducedMotionSafe();
  const root = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { once: true, amount: 0.25 });
  const titleId = useId();
  const hatchId = `hatch${titleId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const ready = hydrated && (inView || reduced);

  const round = (value: number) => Math.round(value * 10 ** decimals) / 10 ** decimals;
  const total = round(segments.reduce((sum, segment) => sum + segment.value, 0));
  const effectiveLimit = limit > 0 ? limit : total > 0 ? total : 1;
  const free = round(Math.max(0, effectiveLimit - total));
  const over = round(Math.max(0, total - effectiveLimit));
  const status: UsageStatus =
    showFreeSegment && limit > 0
      ? total > limit
        ? 'over'
        : total >= limit * warnAt
          ? 'near'
          : 'ok'
      : 'ok';

  const format = (value: number) => `${value.toFixed(decimals)}${unit ? ` ${unit}` : ''}`;
  const limitText = format(effectiveLimit).replace(/\.0+(?= |$)/, '');

  const [store] = useState(() => new Map<string, MotionValue<number>>());
  const amounts = segments.map((segment) => {
    let value = store.get(segment.id);
    if (!value) {
      value = motionValue(0);
      store.set(segment.id, value);
    }
    return value;
  });

  const shownLimit = useMotionValue(effectiveLimit);
  const width = useMotionValue(0);
  const used = useTransform(() => amounts.reduce((sum, amount) => sum + amount.get(), 0));
  const span = useTransform(() => Math.max(shownLimit.get(), used.get(), 1e-6));
  const limitX = useTransform(() => Math.round((shownLimit.get() / span.get()) * width.get()));

  const markerOpacity = useMotionValue(0);
  useEffect(() => {
    if (!showFreeSegment) {
      markerOpacity.jump(0);
      return;
    }
    let isOver = used.get() > shownLimit.get();
    markerOpacity.jump(isOver ? 1 : 0);
    let fading: AnimationPlaybackControls | undefined;
    const check = () => {
      const next = used.get() > shownLimit.get();
      if (next === isOver) return;
      isOver = next;
      fading?.stop();
      if (reduced) markerOpacity.jump(next ? 1 : 0);
      else {
        fading = animate(markerOpacity, next ? 1 : 0, {
          duration: duration.fast,
          ease: [...ease.standard],
        });
      }
    };
    const stops = [used.on('change', check), shownLimit.on('change', check)];
    return () => {
      stops.forEach((stop) => stop());
      fading?.stop();
    };
  }, [markerOpacity, reduced, showFreeSegment, shownLimit, used]);

  const overClip = useTransform(() => `inset(0 0 0 ${limitX.get() + METER_GAP}px)`);

  useLayoutEffect(() => {
    const node = trackRef.current;
    if (!node) return;
    width.set(node.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => width.set(node.clientWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, [width]);

  const values = segments.map((segment) => `${segment.id}:${segment.value}`).join('|');
  const revealed = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const first = !revealed.current;
    revealed.current = true;
    const stops = segments.map((segment, index) => {
      const amount = store.get(segment.id);
      if (!amount || amount.get() === segment.value) return null;
      if (reduced) {
        amount.jump(segment.value);
        return null;
      }
      return soon(() =>
        animate(
          amount,
          segment.value,
          first ? { ...reveal, delay: index * 0.07 } : settle
        )
      );
    });
    return () => stops.forEach((stop) => stop?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, ready, reduced, store]);

  useEffect(() => {
    if (shownLimit.get() === effectiveLimit) return;
    if (reduced) {
      shownLimit.jump(effectiveLimit);
      return;
    }
    return soon(() => animate(shownLimit, effectiveLimit, settle));
  }, [effectiveLimit, reduced, shownLimit]);

  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [roving, setRoving] = useState(0);

  const items = [
    ...segments.map((segment) => ({ id: segment.id, label: segment.label, value: segment.value })),
    ...(showFreeSegment
      ? [{ id: 'free', label: status === 'over' ? overLabel : freeLabel, value: status === 'over' ? over : free }]
      : []),
  ];

  const active = hovered ?? focused ?? pinned;
  const activeItem = items.find((item) => item.id === active) ?? null;
  const legend = useRef<HTMLDivElement>(null);

  const idAt = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect?.width) return null;
    const at = ((clientX - rect.left) / rect.width) * Math.max(effectiveLimit, total);
    if (showFreeSegment && at > effectiveLimit) return 'free';
    let end = 0;
    for (const segment of segments) {
      end += segment.value;
      if (segment.value > 0 && at <= end) return segment.id;
    }
    return showFreeSegment ? 'free' : null;
  };

  const onTrackMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') setHovered(idAt(event.clientX));
  };
  const onTrackTap = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') {
      const id = idAt(event.clientX);
      if (id) setPinned((current) => (current === id ? null : id));
    }
  };
  const onLegendKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      if (pinned || focused) {
        event.preventDefault();
        setPinned(null);
      }
      return;
    }
    const next = (
      {
        ArrowRight: roving + 1,
        ArrowDown: roving + 1,
        ArrowLeft: roving - 1,
        ArrowUp: roving - 1,
        Home: 0,
        End: items.length - 1,
      } as Record<string, number>
    )[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = (next + items.length) % items.length;
    setRoving(index);
    legend.current?.querySelectorAll<HTMLButtonElement>('button')[index]?.focus();
  };

  const headline = ready ? (activeItem ? activeItem.value : total) : 0;
  const shareDenom = showFreeSegment ? effectiveLimit : Math.max(total, 1e-6);
  const share = activeItem ? Math.round((activeItem.value / shareDenom) * 100) : 0;
  const caption = !activeItem
    ? totalCaption || `${unit} of ${limitText} used`
    : activeItem.id === 'free'
      ? `${unit} ${status === 'over' ? 'over the limit' : 'free'}`
      : `${unit} in ${activeItem.label} · ${share}% of ${showFreeSegment ? 'plan' : 'workspace'}`;

  const badge =
    badgeLabel ??
    (status === 'over' ? `${format(over)} over` : status === 'near' ? 'Almost full' : `${format(free)} free`);

  const summary = `${label}: ${format(total)}. ${segments
    .map((segment) => `${segment.label} ${format(segment.value)}`)
    .join(', ')}.`;

  return (
    <div ref={root} className={styles.meter} role="group" aria-labelledby={titleId} data-status={status}>
      <div className={styles.top}>
        <span id={titleId} className={styles.title}>{label}</span>
        <div className={styles.topRight}>
          <StatusBadge status={status} text={badge} reduced={reduced} />
          {headerAction}
        </div>
      </div>

      <p className={styles.total}>
        <span className={styles.srOnly}>{summary}</span>
        <span className={styles.amount} aria-hidden="true">
          <Ticker value={headline} decimals={decimals} reduced={reduced} />
        </span>
        <span className={styles.caption} aria-hidden="true">
          <Swap text={caption} reduced={reduced} />
        </span>
      </p>

      <div className={styles.bar}>
        <div
          ref={trackRef}
          className={styles.track}
          role="img"
          aria-label={summary}
          data-active={active ?? undefined}
          onPointerMove={onTrackMove}
          onPointerLeave={() => setHovered(null)}
          onPointerUp={onTrackTap}
        >
          {segments.map((segment, index) => (
            <MeterSegment
              key={segment.id}
              index={index}
              amounts={amounts}
              span={span}
              width={width}
              highlight={active ? (active === segment.id ? 'on' : 'off') : undefined}
            />
          ))}
          {showFreeSegment && (
            <motion.svg
              className={styles.overflow}
              data-highlight={active ? (active === 'free' ? 'on' : 'off') : undefined}
              style={{ clipPath: overClip, opacity: markerOpacity }}
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                <pattern id={hatchId} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width={2.5} height={6} className={styles.hatch} />
                </pattern>
              </defs>
              <rect className={styles.overTint} width="100%" height="100%" />
              <rect width="100%" height="100%" fill={`url(#${hatchId})`} />
            </motion.svg>
          )}
        </div>
        {showFreeSegment && (
          <motion.span className={styles.limit} style={{ x: limitX, opacity: markerOpacity }} aria-hidden="true" />
        )}
      </div>

      <div ref={legend} className={styles.legend} role="group" aria-label={`${label} by category`} onKeyDown={onLegendKey}>
        {items.map((item, index) => {
          const warning = item.id === 'free' && status === 'over';
          return (
            <button
              key={item.id}
              type="button"
              className={styles.item}
              data-highlight={active ? (active === item.id ? 'on' : 'off') : undefined}
              aria-pressed={pinned === item.id}
              aria-label={`${item.label}, ${format(item.value)}`}
              tabIndex={index === roving ? 0 : -1}
              onClick={() => {
                setRoving(index);
                setPinned((current) => (current === item.id ? null : item.id));
              }}
              onFocus={() => {
                setRoving(index);
                setFocused(item.id);
              }}
              onBlur={() => setFocused(null)}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') setHovered(item.id);
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') setHovered(null);
              }}
            >
              <span className={styles.itemHead}>
                <span className={styles.key} aria-hidden="true">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {warning ? (
                      <motion.span
                        key="alert"
                        className={styles.keyIcon}
                        variants={reduced ? fade : badgeIconPop}
                        initial="hidden"
                        animate="shown"
                        exit="gone"
                      >
                        <TriangleAlert size={12} strokeWidth={2} />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="swatch"
                        className={styles.swatch}
                        data-index={item.id === 'free' ? 'free' : index}
                        variants={reduced ? fade : badgeIconPop}
                        initial="hidden"
                        animate="shown"
                        exit="gone"
                      />
                    )}
                  </AnimatePresence>
                </span>
                <span className={styles.itemLabel}>
                  <Swap text={item.label} reduced={reduced} />
                </span>
              </span>
              <span className={styles.itemValue}>
                <Ticker value={item.value} decimals={decimals} reduced={reduced} />
                {unit && <span className={styles.itemUnit}>{unit}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}

export default UsageMeter;
