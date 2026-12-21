import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PhotoDragValueProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  suffix?: string;
  bipolar?: boolean;
  defaultValue?: number;
  disabled?: boolean;
  onChange: (val: number) => void;
  onCommit?: (val: number) => void;
  className?: string;
}

/**
 * Blender / Affinity-style unified Drag-or-Type value bar:
 * - Drag left/right anywhere on the pill to scrub smoothly (Shift = fine precision)
 * - Click once without dragging to type an exact number manually
 * - Hover reset button (or right-click) restores default value
 */
export const PhotoDragValue: React.FC<PhotoDragValueProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  decimals = 0,
  suffix = '',
  bipolar = false,
  defaultValue,
  disabled = false,
  onChange,
  onCommit,
  className,
}) => {
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    startX: number;
    startVal: number;
    lastVal: number;
    width: number;
    dragged: boolean;
  } | null>(null);

  const snapAndClamp = (raw: number): number => {
    const clamped = Math.max(min, Math.min(max, raw));
    const snapped = step > 0 ? Math.round((clamped - min) / step) * step + min : clamped;
    const bounded = Math.max(min, Math.min(max, snapped));
    const factor = Math.pow(10, decimals);
    return Math.round(bounded * factor) / factor;
  };

  useEffect(() => {
    if (editing) {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.select();
      }
    }
  }, [editing]);

  const formatNum = (v: number) => (decimals > 0 ? v.toFixed(decimals) : String(Math.round(v)));

  const commitDraft = () => {
    setEditing(false);
    const parsed = parseFloat(draft.replace(',', '.'));
    if (Number.isFinite(parsed)) {
      const next = snapAndClamp(parsed);
      onChange(next);
      onCommit?.(next);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || editing || e.button !== 0) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startVal: value,
      lastVal: value,
      width: Math.max(140, rect.width),
      dragged: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || disabled) return;
    const dx = e.clientX - d.startX;
    if (!d.dragged) {
      if (Math.abs(dx) < 3) return;
      d.dragged = true;
      setDragging(true);
    }
    const range = Math.max(0.0001, max - min);
    const mult = e.shiftKey ? 0.2 : e.altKey ? 2 : 1;
    const next = snapAndClamp(d.startVal + (dx / d.width) * range * mult);
    if (next !== d.lastVal) {
      d.lastVal = next;
      onChange(next);
    }
  };

  const handlePointerUp = () => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    setDragging(false);

    if (d.dragged) {
      if (d.lastVal !== d.startVal) {
        onCommit?.(d.lastVal);
      }
      return;
    }

    // Pure click without dragging -> switch straight to manual entry
    setDraft(formatNum(value));
    setEditing(true);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (defaultValue === undefined || disabled) return;
    e.preventDefault();
    onChange(defaultValue);
    onCommit?.(defaultValue);
  };

  const clamped = Math.max(min, Math.min(max, value));
  const pct = ((clamped - min) / Math.max(0.0001, max - min)) * 100;
  const zeroPct = ((0 - min) / Math.max(0.0001, max - min)) * 100;
  const fillLeft = bipolar ? Math.min(zeroPct, pct) : 0;
  const fillWidth = bipolar ? Math.abs(pct - zeroPct) : pct;
  const isModified = defaultValue !== undefined && Math.abs(value - defaultValue) > Math.max(step * 0.25, 0.001);

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
        setDragging(false);
      }}
      onContextMenu={handleContextMenu}
      title="Drag left or right to adjust · Click to type a value · Right-click to reset"
      className={cn(
        'group relative h-[28px] w-full rounded-[7px] bg-[#1c1c1f] hover:bg-[#222227] overflow-hidden select-none transition-colors flex items-center justify-between px-2.5',
        !editing && !disabled && 'cursor-ew-resize',
        dragging && 'bg-[#232329]',
        editing && 'ring-1 ring-[#8f74c9]/80 bg-[#18181b]',
        disabled && 'opacity-35 pointer-events-none',
        className
      )}
    >
      {/* Subtle proportional studio-plum fill bar */}
      {!editing && (
        <div
          className={cn(
            'pointer-events-none absolute top-0 bottom-0 transition-colors',
            dragging ? 'bg-[#8f74c9]/40' : 'bg-[#624e94]/35 group-hover:bg-[#6e58a6]/45'
          )}
          style={{ left: `${fillLeft}%`, width: `${fillWidth}%` }}
        />
      )}

      {/* Center zero hairline for bipolar adjustments */}
      {bipolar && !editing && (
        <div
          className="pointer-events-none absolute top-1.5 bottom-1.5 w-px bg-white/[0.12]"
          style={{ left: `${zeroPct}%` }}
        />
      )}

      <span className="relative z-10 text-[11.5px] text-[#b4b4be] group-hover:text-[#e0e0e6] truncate pr-2 pointer-events-none">
        {label}
      </span>

      {editing ? (
        <input
          ref={inputRef}
          type="text"
          value={draft}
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
              const next = snapAndClamp(value + dir * step * (e.shiftKey ? 10 : 1));
              setDraft(formatNum(next));
              onChange(next);
              onCommit?.(next);
            }
          }}
          className="relative z-10 w-[86px] bg-transparent text-right photo-tabular text-[12px] text-white outline-none"
        />
      ) : (
        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
          {isModified && defaultValue !== undefined && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onChange(defaultValue);
                onCommit?.(defaultValue);
              }}
              title={`Reset ${label}`}
              className="opacity-0 group-hover:opacity-100 w-4 h-4 rounded inline-flex items-center justify-center text-[#9898a6] hover:text-white transition-opacity cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          )}
          <span className="photo-tabular text-[12px] text-[#ececf2] pointer-events-none">
            {bipolar && value > 0 ? `+${formatNum(value)}` : formatNum(value)}
            {suffix}
          </span>
        </div>
      )}
    </div>
  );
};
