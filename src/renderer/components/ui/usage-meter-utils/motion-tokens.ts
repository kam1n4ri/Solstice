export const motionTokens = {
  spring: {
    smooth: { visualDuration: 0.38, bounce: 0.08 },
    morph: { visualDuration: 0.3, bounce: 0.1 },
    snappy: { type: 'spring' as const, visualDuration: 0.22, bounce: 0.14 },
  },
  duration: {
    instant: 0.1,
    fast: 0.16,
    considered: 0.36,
  },
  ease: {
    enter: [0.22, 1, 0.36, 1] as const,
    standard: [0.22, 1, 0.36, 1] as const,
  },
  blur: {
    subtle: 2,
    soft: 4,
  },
} as const;
