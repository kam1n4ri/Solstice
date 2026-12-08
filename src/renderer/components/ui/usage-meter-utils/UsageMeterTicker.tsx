import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  cancelFrame,
  frame,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
  type Variants,
} from 'motion/react';
import { motionTokens } from './motion-tokens';
import styles from './usage-meter.module.css';

const { spring, ease, blur } = motionTokens;

export const physical = (
  { visualDuration, bounce }: { visualDuration: number; bounce: number },
  restDelta = 0.001
) => {
  const root = (2 * Math.PI) / (visualDuration * 1.2);
  return {
    type: 'spring' as const,
    stiffness: root * root,
    damping: 2 * (1 - bounce) * root,
    restDelta,
    restSpeed: restDelta * 2,
  };
};

const turn = physical(spring.smooth);
const fit = physical(spring.morph, 0.01);

export function soon(start: () => { stop: () => void }) {
  let controls: { stop: () => void } | null = null;
  const run = () => {
    controls = start();
  };
  frame.update(run);
  return () => {
    cancelFrame(run);
    controls?.stop();
  };
}

export const rise: Variants = {
  hidden: (direction: number) => ({
    opacity: 0,
    y: `${0.3 * direction}em`,
    scale: 1,
    filter: `blur(${blur.soft}px)`,
  }),
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: { duration: 0.22, ease: [...ease.enter] },
  },
  gone: (direction: number) => ({
    opacity: 0,
    y: `${-0.3 * direction}em`,
    scale: 1,
    filter: `blur(${blur.subtle}px)`,
    transition: { duration: 0.14, ease: [...ease.standard] },
  }),
};

export const fade: Variants = {
  hidden: { opacity: 0, y: 0, scale: 1, filter: 'blur(0px)' },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: { duration: 0.15 },
  },
  gone: {
    opacity: 0,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: { duration: 0.1 },
  },
};

export function Swap({
  text,
  reduced,
  direction = 1,
}: {
  text: string;
  reduced: boolean;
  direction?: number;
}) {
  return (
    <span className={styles.swap}>
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.span
          key={text}
          className={styles.swapText}
          custom={direction}
          variants={reduced ? fade : rise}
          initial="hidden"
          animate="shown"
          exit="gone"
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

type Part = { key: string; digit: number } | { key: string; text: string };
const formats = new Map<number, Intl.NumberFormat>();

function partsFor(value: number, decimals: number): Part[] {
  let format = formats.get(decimals);
  if (!format) {
    format = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formats.set(decimals, format);
  }
  const parts = format.formatToParts(value);
  let place = parts.reduce(
    (count, part) => count + (part.type === 'integer' ? part.value.length : 0),
    0
  );
  let fraction = 0;
  return parts.flatMap((part, index): Part[] => {
    if (part.type === 'integer')
      return [...part.value].map((char) => ({
        key: `i${--place}`,
        digit: Number(char),
      }));
    if (part.type === 'fraction')
      return [...part.value].map((char) => ({
        key: `f${fraction++}`,
        digit: Number(char),
      }));
    return [
      {
        key:
          part.type === 'group'
            ? `g${place}`
            : part.type === 'decimal'
              ? 'd'
              : `${part.type}${index}`,
        text: part.value,
      },
    ];
  });
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Glyph({ position, digit }: { position: MotionValue<number>; digit: number }) {
  const offset = useTransform(
    position,
    (current) => ((((digit - current) % 10) + 15) % 10) - 5
  );
  const y = useTransform(offset, (current) => `${current}em`);
  const opacity = useTransform(offset, (current) => Math.max(0, 1 - Math.abs(current)));
  const filter = useTransform(offset, (current) =>
    Math.abs(current) < 0.02 || Math.abs(current) >= 1
      ? 'none'
      : `blur(${(Math.abs(current) * blur.subtle).toFixed(2)}px)`
  );
  return (
    <motion.span className={styles.glyph} style={{ y, opacity, filter }}>
      {digit}
    </motion.span>
  );
}

const column = {
  initial: { width: 0, opacity: 0 },
  animate: { width: 'auto', opacity: 1 },
  exit: { width: 0, opacity: 0 },
};

function Column({
  digit,
  direction,
  reduced,
}: {
  digit: number;
  direction: number;
  reduced: boolean;
}) {
  const position = useMotionValue(digit);
  const wheel = useRef({ digit, target: digit });
  const running = useRef<(() => void) | null>(null);
  useEffect(() => () => running.current?.(), []);
  useEffect(() => {
    const state = wheel.current;
    if (state.digit === digit) return;
    state.target +=
      direction < 0
        ? -((state.digit - digit + 10) % 10)
        : (digit - state.digit + 10) % 10;
    state.digit = digit;
    running.current?.();
    if (reduced) {
      position.jump(state.target);
      running.current = null;
      return;
    }
    const target = state.target;
    running.current = soon(() => animate(position, target, turn));
  }, [digit, direction, position, reduced]);

  return (
    <motion.span
      className={styles.column}
      {...column}
      transition={reduced ? { duration: 0 } : fit}
    >
      <span className={styles.sizer}>0</span>
      {DIGITS.map((item) => (
        <Glyph key={item} position={position} digit={item} />
      ))}
    </motion.span>
  );
}

export function Ticker({
  value,
  decimals,
  reduced,
}: {
  value: number;
  decimals: number;
  reduced: boolean;
}) {
  const [trend, setTrend] = useState({ value, direction: 1 });
  if (trend.value !== value) {
    setTrend({ value, direction: value > trend.value ? 1 : -1 });
  }
  return (
    <span className={styles.ticker} aria-hidden="true">
      <AnimatePresence initial={false}>
        {partsFor(value, decimals).map((part) =>
          'digit' in part ? (
            <Column
              key={part.key}
              digit={part.digit}
              direction={trend.direction}
              reduced={reduced}
            />
          ) : (
            <motion.span
              key={part.key}
              className={styles.symbol}
              {...column}
              transition={reduced ? { duration: 0 } : fit}
            >
              {part.text}
            </motion.span>
          )
        )}
      </AnimatePresence>
    </span>
  );
}
