import React from 'react';
import { Copy, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { PEN_COLORS, TEXT_SIZE_STEPS } from './PdfAnnotationTypes';
import { cn } from '@/lib/utils';

interface PdfTextMiniBarProps {
  color: string;
  fontSize: number;
  placeBelow?: boolean;
  alignRight?: boolean;
  onChangeColor: (color: string) => void;
  onChangeFontSize: (size: number) => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

/** Compact floating style and action bar anchored to a selected PDF text note. */
export const PdfTextMiniBar: React.FC<PdfTextMiniBarProps> = ({
  color,
  fontSize,
  placeBelow = false,
  alignRight = false,
  onChangeColor,
  onChangeFontSize,
  onEdit,
  onDuplicate,
  onDelete,
}) => {
  const stepSize = (dir: -1 | 1) => {
    if (dir < 0) {
      const lower = [...TEXT_SIZE_STEPS].reverse().find((s) => s < fontSize);
      onChangeFontSize(lower ?? Math.max(8, fontSize - 2));
    } else {
      const higher = TEXT_SIZE_STEPS.find((s) => s > fontSize);
      onChangeFontSize(higher ?? Math.min(48, fontSize + 2));
    }
  };

  return (
    <motion.div
      data-text-minibar="true"
      initial={{ opacity: 0, y: placeBelow ? -4 : 4, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: placeBelow ? -4 : 4, scale: 0.95 }}
      transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'no-print absolute z-40 flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#28282d] border border-slate-900/[0.08] dark:border-transparent shadow-[0_10px_28px_-6px_rgba(15,23,42,0.20)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.58)] text-xs select-none whitespace-nowrap',
        alignRight ? 'right-0' : 'left-0',
        placeBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
      )}
    >
      {/* Ink Color Dots */}
      <div className="flex items-center gap-1 px-1">
        {PEN_COLORS.map((c) => {
          const active = color === c.hex;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onChangeColor(c.hex)}
              className={cn(
                'w-3.5 h-3.5 rounded-full transition-transform cursor-pointer',
                active ? 'scale-125 shadow-[0_1px_4px_rgba(15,23,42,0.3)]' : 'opacity-75 hover:opacity-100 hover:scale-110'
              )}
              style={{ backgroundColor: c.hex }}
              title={c.name}
            />
          );
        })}
      </div>

      <div className="h-3.5 w-px bg-slate-900/[0.08] dark:bg-white/[0.1] mx-0.5" />

      {/* Font Size Steppers */}
      <button
        type="button"
        disabled={fontSize <= 8}
        onClick={() => stepSize(-1)}
        className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] disabled:opacity-30 transition-colors cursor-pointer"
        title="Decrease font size"
      >
        <Minus className="w-3 h-3" />
      </button>
      <span className="text-[10.5px] font-mono font-semibold text-on-surface min-w-[28px] text-center">
        {fontSize}pt
      </span>
      <button
        type="button"
        disabled={fontSize >= 48}
        onClick={() => stepSize(1)}
        className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] disabled:opacity-30 transition-colors cursor-pointer"
        title="Increase font size"
      >
        <Plus className="w-3 h-3" />
      </button>

      <div className="h-3.5 w-px bg-slate-900/[0.08] dark:bg-white/[0.1] mx-0.5" />

      <button
        type="button"
        onClick={onEdit}
        className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
        title="Edit text (Double-click)"
      >
        <Pencil className="w-3 h-3" />
      </button>
      <button
        type="button"
        onClick={onDuplicate}
        className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
        title="Duplicate note"
      >
        <Copy className="w-3 h-3" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
        title="Delete note (Del)"
      >
        <Trash2 className="w-3 h-3" />
      </button>
    </motion.div>
  );
};
