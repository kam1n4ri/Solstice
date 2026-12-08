import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type HoldButtonVariant = 'rose' | 'neutral';
export type HoldButtonSize = 'sm' | 'md';

export interface HoldButtonProps {
  /** Idle label displayed before holding (e.g. "Hold to Delete"). */
  label?: string;
  /** Label shown briefly once the hold completes. */
  completedLabel?: string;
  /** Optional busy state controlled by the parent after completion. */
  isLoading?: boolean;
  loadingLabel?: string;
  /** Duration in milliseconds required to complete the hold. Defaults to 850ms. */
  holdDuration?: number;
  variant?: HoldButtonVariant;
  size?: HoldButtonSize;
  disabled?: boolean;
  icon?: React.ReactNode;
  onComplete: () => void;
  className?: string;
  ariaLabel?: string;
}

const VARIANT_CLASSES: Record<
  HoldButtonVariant,
  { base: string; fill: string; complete: string }
> = {
  rose: {
    base: 'bg-rose-50/75 dark:bg-rose-950/35 border-rose-200/80 dark:border-rose-800/45 text-rose-700/90 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50',
    fill: 'bg-rose-200/65 dark:bg-rose-500/25',
    complete:
      'bg-rose-100/95 dark:bg-rose-900/60 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200',
  },
  neutral: {
    base: 'bg-surface-container-lowest dark:bg-surface-container border-outline-variant/25 dark:border-white/[0.06] text-on-surface hover:bg-white dark:hover:bg-[#2b2f3a]',
    fill: 'bg-slate-200/75 dark:bg-white/[0.14]',
    complete:
      'bg-slate-100 dark:bg-[#232939] border-outline-variant/45 dark:border-white/[0.16] text-on-surface',
  },
};

const SIZE_CLASSES: Record<HoldButtonSize, string> = {
  sm: 'h-8 px-3 text-[11px] rounded-xl gap-1.5',
  md: 'h-9 px-4 text-xs rounded-xl gap-2 min-w-[144px]',
};

/**
 * Press-and-hold confirmation button inspired by Kokonut UI.
 * Tracks hold progress smoothly, drains back proportionally on early release,
 * and confirms cleanly without harsh saturated color fills.
 */
export const HoldButton: React.FC<HoldButtonProps> = ({
  label = 'Hold to Delete',
  completedLabel = 'Confirmed',
  isLoading = false,
  loadingLabel = 'Deleting...',
  holdDuration = 850,
  variant = 'rose',
  size = 'md',
  disabled = false,
  icon,
  onComplete,
  className,
  ariaLabel,
}) => {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [completed, setCompleted] = useState(false);

  const rafRef = useRef<number | null>(null);
  const progressRef = useRef(0);
  const lastTimeRef = useRef(0);
  const completedRef = useRef(false);

  const stopAnim = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopAnim();
  }, [stopAnim]);

  useEffect(() => {
    if (!disabled && !isLoading) return;
    stopAnim();
    setHolding(false);
    progressRef.current = 0;
    setProgress(0);
    completedRef.current = false;
    setCompleted(false);
  }, [disabled, isLoading, stopAnim]);

  const startHold = useCallback(() => {
    if (disabled || isLoading || completedRef.current) return;
    stopAnim();
    setHolding(true);
    lastTimeRef.current = performance.now();

    const step = (now: number) => {
      const dt = Math.max(0, now - lastTimeRef.current);
      lastTimeRef.current = now;
      const next = Math.min(1, progressRef.current + dt / holdDuration);
      progressRef.current = next;
      setProgress(next);

      if (next >= 1) {
        completedRef.current = true;
        setCompleted(true);
        setHolding(false);
        rafRef.current = null;
        onComplete();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [disabled, isLoading, holdDuration, onComplete, stopAnim]);

  const releaseHold = useCallback(() => {
    if (!holding || completedRef.current) return;
    stopAnim();
    setHolding(false);
    lastTimeRef.current = performance.now();

    // Drain back cleanly proportional to progress (slightly snappier than fill)
    const drainDuration = Math.max(140, holdDuration * 0.45);

    const stepDrain = (now: number) => {
      const dt = Math.max(0, now - lastTimeRef.current);
      lastTimeRef.current = now;
      const next = Math.max(0, progressRef.current - dt / drainDuration);
      progressRef.current = next;
      setProgress(next);
      if (next <= 0) {
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(stepDrain);
    };

    rafRef.current = requestAnimationFrame(stepDrain);
  }, [holding, holdDuration, stopAnim]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      startHold();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      releaseHold();
    }
  };

  const theme = VARIANT_CLASSES[variant];
  const displayLabel = isLoading ? loadingLabel : completed ? completedLabel : label;
  const displayedIcon = isLoading ? (
    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
  ) : completed ? (
    <Check className="h-3.5 w-3.5 shrink-0" />
  ) : (
    icon ?? <Trash2 className="h-3.5 w-3.5 shrink-0" />
  );

  return (
    <button
      type="button"
      disabled={disabled || isLoading}
      aria-label={ariaLabel || label}
      data-holding={holding || undefined}
      data-complete={completed || undefined}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold();
      }}
      onPointerUp={releaseHold}
      onPointerCancel={releaseHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={releaseHold}
      className={cn(
        'relative inline-flex items-center justify-center font-medium border overflow-hidden select-none touch-none cursor-pointer',
        'shadow-[0_1px_3px_rgba(15,23,42,0.06)] transition-[background-color,border-color,color,transform] duration-150',
        'active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15',
        'disabled:opacity-50 disabled:pointer-events-none',
        SIZE_CLASSES[size],
        completed ? theme.complete : theme.base,
        className
      )}
    >
      <span
        aria-hidden="true"
        style={{ width: `${Math.round(progress * 1000) / 10}%` }}
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 transition-none',
          theme.fill,
          completed && 'opacity-0'
        )}
      />

      <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
        {displayedIcon}
        <span>{displayLabel}</span>
      </span>
    </button>
  );
};
