import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DropdownOption<T extends string = string> {
  value: T;
  label: string;
  dividerBefore?: boolean;
}

interface PhotoDropdownProps<T extends string = string> {
  value: T;
  options: Array<DropdownOption<T>>;
  onChange: (value: T) => void;
  disabled?: boolean;
  displayLabel?: string;
  align?: 'left' | 'right';
  direction?: 'down' | 'up';
  variant?: 'pill' | 'ghost';
  className?: string;
  menuWidthClass?: string;
}

/** Custom frosted dark macOS/Affinity dropdown — never renders ugly native OS white <select> boxes. */
export function PhotoDropdown<T extends string = string>({
  value,
  options,
  onChange,
  disabled = false,
  displayLabel,
  align = 'left',
  direction = 'down',
  variant = 'pill',
  className,
  menuWidthClass = 'min-w-[160px]',
}: PhotoDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const currentLabel = displayLabel ?? options.find((o) => o.value === value)?.label ?? value;

  return (
    <div ref={rootRef} className={cn('relative inline-flex', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          variant === 'ghost'
            ? 'h-[24px] px-2 rounded-[5px] inline-flex items-center justify-between gap-1.5 text-[12px] font-medium text-[#ececf0] hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none'
            : 'photo-pill-control w-full h-[28px] px-2.5 inline-flex items-center justify-between gap-2 text-[12.5px] text-[#f0f0f4] cursor-pointer disabled:opacity-35 disabled:pointer-events-none',
          open && variant === 'pill' && 'bg-[#3d3d44]',
          open && variant === 'ghost' && 'bg-white/[0.11]'
        )}
      >
        <span className="truncate font-normal">{currentLabel}</span>
        <ChevronsUpDown className="w-3 h-3 text-[#8c8c96] shrink-0" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: direction === 'down' ? -4 : 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: direction === 'down' ? -3 : 3, scale: 0.98 }}
            transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'absolute z-50 max-h-[260px] overflow-y-auto photo-scroll p-1 rounded-[8px] bg-[#2a2a2f] border border-black/50 shadow-[0_12px_32px_rgba(0,0,0,0.65)]',
              menuWidthClass,
              align === 'right' ? 'right-0' : 'left-0',
              direction === 'down' ? 'top-[calc(100%+4px)]' : 'bottom-[calc(100%+4px)]'
            )}
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <React.Fragment key={opt.value}>
                  {opt.dividerBefore && <div className="my-1 border-t border-white/[0.08]" />}
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={cn(
                      'w-full px-2.5 py-1.5 rounded-[6px] flex items-center justify-between gap-3 text-[12px] text-left transition-colors cursor-pointer',
                      active
                        ? 'bg-[#624e94] text-white font-medium'
                        : 'text-[#e0e0e6] hover:bg-white/[0.09] hover:text-white'
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                </React.Fragment>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface PhotoCheckboxProps {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  className?: string;
}

/** Crisp custom dark macOS-style checkbox (replaces clunky default Linux/HTML checkboxes). */
export const PhotoCheckbox: React.FC<PhotoCheckboxProps> = ({
  checked,
  label,
  onChange,
  className,
}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className={cn(
      'inline-flex items-center gap-2 text-[12px] text-[#d4d4dc] hover:text-white transition-colors cursor-pointer select-none shrink-0',
      className
    )}
  >
    <span
      className={cn(
        'w-[16px] h-[16px] rounded-[4px] inline-flex items-center justify-center transition-colors',
        checked
          ? 'bg-[#8f74c9] text-white'
          : 'bg-[#1c1c1f] text-transparent hover:bg-[#17171a]'
      )}
    >
      <Check className="w-3 h-3 stroke-[2.8]" />
    </span>
    <span>{label}</span>
  </button>
);

interface PhotoSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  bipolar?: boolean;
  onChange: (v: number) => void;
  onCommit?: () => void;
  onReset?: () => void;
  className?: string;
}

/** Ref #2 & Affinity-inspired sleek slider with live blue progress track (supports center-origin bipolar fill). */
export const PhotoSlider: React.FC<PhotoSliderProps> = ({
  value,
  min,
  max,
  step = 1,
  disabled = false,
  bipolar = false,
  onChange,
  onCommit,
  onReset,
  className,
}) => {
  const span = Math.max(1e-5, max - min);
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100));
  const zeroPct = Math.max(0, Math.min(100, ((0 - min) / span) * 100));
  const fillLeft = bipolar ? Math.min(zeroPct, pct) : 0;
  const fillWidth = bipolar ? Math.abs(pct - zeroPct) : pct;

  return (
    <div
      className={cn(
        'relative h-[16px] flex items-center select-none',
        disabled && 'opacity-35 pointer-events-none',
        className
      )}
    >
      {/* Background track */}
      <div className="pointer-events-none absolute inset-x-0 h-[3px] rounded-full bg-white/[0.12] overflow-hidden">
        <div
          className="absolute top-0 bottom-0 rounded-full bg-[#8f74c9]"
          style={{ left: `${fillLeft}%`, width: `${fillWidth}%` }}
        />
      </div>

      {/* Center tick for bipolar sliders */}
      {bipolar && (
        <div
          className="pointer-events-none absolute w-[1.5px] h-[7px] rounded-full bg-white/25 -translate-x-1/2"
          style={{ left: `${zeroPct}%` }}
        />
      )}

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        onMouseUp={() => onCommit?.()}
        onTouchEnd={() => onCommit?.()}
        onDoubleClick={() => {
          onReset?.();
          onCommit?.();
        }}
        className="photo-slider-input relative z-10 w-full"
      />
    </div>
  );
};
