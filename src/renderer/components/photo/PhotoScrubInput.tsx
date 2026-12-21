import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface PhotoScrubInputProps {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  decimals?: number;
  disabled?: boolean;
  onChange: (val: number) => void;
  onCommit?: (val: number) => void;
  className?: string;
  inputWidthClass?: string;
}

/**
 * Compact Drag-or-Type numeric field (Transform W/H/X/Y/Angle & top Options Bar):
 * - Drag horizontally ANYWHERE on the label or pill to scrub smoothly
 * - Click once without dragging to enter an exact value manually
 */
export const PhotoScrubInput: React.FC<PhotoScrubInputProps> = ({
  label,
  value,
  min = -100000,
  max = 100000,
  step = 1,
  suffix,
  decimals = 0,
  disabled = false,
  onChange,
  onCommit,
  className,
  inputWidthClass = 'w-[68px]',
}) => {
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    startX: number;
    startVal: number;
    lastVal: number;
    dragged: boolean;
  } | null>(null);

  const clamp = (v: number) => {
    const clamped = Math.max(min, Math.min(max, v));
    const factor = Math.pow(10, decimals);
    return Math.round(clamped * factor) / factor;
  };

  const formatNum = (v: number) => (decimals > 0 ? v.toFixed(decimals) : String(Math.round(v)));

  useEffect(() => {
    if (editing) {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.select();
      }
    }
  }, [editing]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled || editing || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startVal: value, lastVal: value, dragged: false };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || disabled) return;
    const dx = e.clientX - d.startX;
    if (!d.dragged) {
      if (Math.abs(dx) < 3) return;
      d.dragged = true;
      setDragging(true);
    }
    const mult = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
    const next = clamp(d.startVal + dx * step * 0.5 * mult);
    if (next !== d.lastVal) {
      d.lastVal = next;
      onChange(next);
    }
  };

  const handlePointerUp = (enterEditOnClick: boolean) => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    setDragging(false);

    if (d.dragged) {
      if (d.lastVal !== d.startVal) onCommit?.(d.lastVal);
      return;
    }
    if (enterEditOnClick) {
      setDraft(formatNum(value));
      setEditing(true);
    }
  };

  const commitDraft = () => {
    setEditing(false);
    const parsed = parseFloat(draft.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed);
      onChange(next);
      onCommit?.(next);
    }
  };

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5',
        disabled && 'opacity-35 pointer-events-none',
        className
      )}
    >
      {label && (
        <span
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => handlePointerUp(true)}
          title="Drag left or right to adjust · Click to type"
          className="text-[12px] font-medium text-[#9898a2] hover:text-[#ececf0] cursor-ew-resize select-none transition-colors shrink-0 min-w-[14px]"
        >
          {label}
        </span>
      )}

      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              commitDraft();
            } else if (e.key === 'Escape') {
              setEditing(false);
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const dir = e.key === 'ArrowUp' ? 1 : -1;
              const next = clamp(value + dir * step * (e.shiftKey ? 10 : 1));
              setDraft(formatNum(next));
              onChange(next);
              onCommit?.(next);
            }
          }}
          className={cn(
            'photo-input-field photo-tabular h-[28px] px-2.5 text-[12.5px] text-left ring-1 ring-[#8f74c9]/80',
            inputWidthClass
          )}
        />
      ) : (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => handlePointerUp(true)}
          onPointerCancel={() => {
            dragRef.current = null;
            setDragging(false);
          }}
          title="Drag left or right to adjust · Click to type manually"
          className={cn(
            'photo-input-field photo-tabular h-[28px] px-2.5 text-[12.5px] flex items-center cursor-ew-resize select-none transition-colors hover:bg-[#232329]',
            dragging && 'bg-[#262630] ring-1 ring-[#8f74c9]/50',
            inputWidthClass
          )}
        >
          <span className="truncate">{formatNum(value)}</span>
        </div>
      )}

      {suffix && (
        <span className="text-[11.5px] text-[#848490] select-none shrink-0">{suffix}</span>
      )}
    </div>
  );
};
