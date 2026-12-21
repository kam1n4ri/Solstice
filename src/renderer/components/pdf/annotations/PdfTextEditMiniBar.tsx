import React from 'react';
import { Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { PEN_COLORS, TEXT_SIZE_STEPS } from './PdfAnnotationTypes';
import { cn } from '@/lib/utils';

interface PdfTextEditMiniBarProps {
  fontFamily: 'sans' | 'serif' | 'mono';
  bold: boolean;
  italic: boolean;
  fontSize: number;
  color: string;
  originalColor?: string;
  isModified: boolean;
  placeBelow?: boolean;
  alignRight?: boolean;
  onChangeFamily: (family: 'sans' | 'serif' | 'mono') => void;
  onToggleBold: () => void;
  onToggleItalic: () => void;
  onChangeFontSize: (size: number) => void;
  onChangeColor: (color: string) => void;
  onClearText: () => void;
  onRevert: () => void;
}

/** Floating style & action bar anchored to an edited PDF text line. */
export const PdfTextEditMiniBar: React.FC<PdfTextEditMiniBarProps> = ({
  fontFamily,
  bold,
  italic,
  fontSize,
  color,
  originalColor,
  isModified,
  placeBelow = false,
  alignRight = false,
  onChangeFamily,
  onToggleBold,
  onToggleItalic,
  onChangeFontSize,
  onChangeColor,
  onClearText,
  onRevert,
}) => {
  const stepSize = (dir: -1 | 1) => {
    const rounded = Math.round(fontSize);
    if (dir < 0) {
      const lower = [...TEXT_SIZE_STEPS].reverse().find((s) => s < rounded);
      onChangeFontSize(lower ?? Math.max(6, rounded - 1));
    } else {
      const higher = TEXT_SIZE_STEPS.find((s) => s > rounded);
      onChangeFontSize(higher ?? Math.min(72, rounded + 2));
    }
  };

  const swatches = originalColor && !PEN_COLORS.some((c) => c.hex.toLowerCase() === originalColor.toLowerCase())
    ? [{ id: 'orig', name: 'Original Color', hex: originalColor }, ...PEN_COLORS.slice(0, 4)]
    : PEN_COLORS.slice(0, 5);

  return (
    <motion.div
      data-text-edit-bar="true"
      initial={{ opacity: 0, y: placeBelow ? -4 : 4, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: placeBelow ? -4 : 4, scale: 0.96 }}
      transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'no-print absolute z-40 flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#28282d] border border-slate-900/[0.08] dark:border-transparent shadow-[0_10px_28px_-6px_rgba(15,23,42,0.22)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.58)] text-xs select-none whitespace-nowrap',
        alignRight ? 'right-0' : 'left-0',
        placeBelow ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
      )}
    >
      {/* Font Family Switcher */}
      <div className="flex items-center p-0.5 rounded-lg bg-[#f6f8fb] dark:bg-[#1c1c20]">
        {(['sans', 'serif', 'mono'] as const).map((fam) => (
          <button
            key={fam}
            type="button"
            onClick={() => onChangeFamily(fam)}
            className={cn(
              'px-1.5 h-5 rounded-md text-[10px] font-medium capitalize transition-colors cursor-pointer',
              fontFamily === fam
                ? 'bg-white dark:bg-[#35353d] text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_2px_rgba(15,23,42,0.08)] dark:shadow-none'
                : 'text-slate-500 hover:text-on-surface'
            )}
          >
            {fam}
          </button>
        ))}
      </div>

      {/* Bold & Italic */}
      <button
        type="button"
        onClick={onToggleBold}
        className={cn(
          'w-6 h-6 rounded-lg text-[11px] font-bold flex items-center justify-center transition-colors cursor-pointer',
          bold
            ? 'bg-slate-900/[0.08] dark:bg-white/[0.14] text-on-surface'
            : 'text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07]'
        )}
        title="Bold"
      >
        B
      </button>
      <button
        type="button"
        onClick={onToggleItalic}
        className={cn(
          'w-6 h-6 rounded-lg text-[11px] font-serif italic flex items-center justify-center transition-colors cursor-pointer',
          italic
            ? 'bg-slate-900/[0.08] dark:bg-white/[0.14] text-on-surface'
            : 'text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07]'
        )}
        title="Italic"
      >
        I
      </button>

      <div className="h-3.5 w-px bg-slate-900/[0.08] dark:bg-white/[0.1] mx-0.5" />

      {/* Font Size Steppers */}
      <button
        type="button"
        disabled={fontSize <= 6}
        onClick={() => stepSize(-1)}
        className="w-5 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] disabled:opacity-30 cursor-pointer"
        title="Smaller font"
      >
        <Minus className="w-3 h-3" />
      </button>
      <span className="text-[10px] font-mono font-semibold text-on-surface min-w-[26px] text-center">
        {Math.round(fontSize)}pt
      </span>
      <button
        type="button"
        disabled={fontSize >= 72}
        onClick={() => stepSize(1)}
        className="w-5 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] disabled:opacity-30 cursor-pointer"
        title="Larger font"
      >
        <Plus className="w-3 h-3" />
      </button>

      <div className="h-3.5 w-px bg-slate-900/[0.08] dark:bg-white/[0.1] mx-0.5" />

      {/* Color Swatches */}
      <div className="flex items-center gap-1 px-0.5">
        {swatches.map((c) => {
          const active = color.toLowerCase() === c.hex.toLowerCase();
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onChangeColor(c.hex)}
              className={cn(
                'w-3 h-3 rounded-full transition-transform cursor-pointer',
                active ? 'scale-125 shadow-[0_1px_3px_rgba(15,23,42,0.3)]' : 'opacity-75 hover:opacity-100'
              )}
              style={{ backgroundColor: c.hex }}
              title={c.name}
            />
          );
        })}
      </div>

      <div className="h-3.5 w-px bg-slate-900/[0.08] dark:bg-white/[0.1] mx-0.5" />

      {isModified && (
        <button
          type="button"
          onClick={onRevert}
          className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
          title="Restore original PDF text"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      )}
      <button
        type="button"
        onClick={onClearText}
        className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
        title="Delete text from page"
      >
        <Trash2 className="w-3 h-3" />
      </button>
    </motion.div>
  );
};
