import React from 'react';
import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { PEN_COLORS, TEXT_FONT_SIZES } from './PdfAnnotationTypes';
import { cn } from '@/lib/utils';

interface PdfTextOptionsPanelProps {
  textColor: string;
  onSelectTextColor: (color: string) => void;
  textSize: number;
  onSelectTextSize: (size: number) => void;
}

/** Monochrome font-size, ink-color controls, and live sample preview for PDF text notes. */
export const PdfTextOptionsPanel: React.FC<PdfTextOptionsPanelProps> = ({
  textColor,
  onSelectTextColor,
  textSize,
  onSelectTextSize,
}) => {
  const activeColor = PEN_COLORS.find((c) => c.hex === textColor) || PEN_COLORS[0];

  return (
    <div className="pt-2.5 space-y-3">
      <div>
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2">
          <span className="font-medium text-slate-600 dark:text-slate-300">Color</span>
          <span>{activeColor.name}</span>
        </div>
        <div className="flex items-center justify-between gap-1.5">
          {PEN_COLORS.map((c) => {
            const isSelected = textColor === c.hex;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectTextColor(c.hex)}
                className={cn(
                  'w-5 h-5 rounded-full transition-all cursor-pointer flex items-center justify-center',
                  isSelected
                    ? 'scale-110 shadow-[0_3px_10px_rgba(15,23,42,0.22)]'
                    : 'hover:scale-105 opacity-85 hover:opacity-100'
                )}
                style={{ backgroundColor: c.hex }}
                title={c.name}
              >
                {isSelected && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
          <span className="font-medium text-slate-600 dark:text-slate-300">Size</span>
          <span className="font-mono">{textSize}pt</span>
        </div>
        <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-xl relative">
          {TEXT_FONT_SIZES.map((sz) => {
            const isSelected = textSize === sz;
            return (
              <button
                key={sz}
                type="button"
                onClick={() => onSelectTextSize(sz)}
                className={cn(
                  'relative py-1.5 rounded-lg text-[11px] font-mono transition-colors cursor-pointer z-10',
                  isSelected ? 'text-on-surface font-semibold' : 'text-slate-500 hover:text-on-surface'
                )}
              >
                {isSelected && (
                  <motion.span
                    layoutId="pdf-text-size-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white dark:bg-[#35353d] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none -z-10"
                  />
                )}
                {sz}pt
              </button>
            );
          })}
        </div>
      </div>

      {/* Live text preview on light paper surface so dark ink stays crisp in dark mode */}
      <div className="h-9 rounded-xl bg-[#f6f8fb] dark:bg-white/95 px-3 flex items-center justify-center overflow-hidden">
        <span
          className="font-sans font-medium truncate transition-all duration-150"
          style={{
            color: textColor,
            fontSize: `${Math.min(18, Math.max(11, textSize * 0.78))}px`,
          }}
        >
          Sample note text
        </span>
      </div>
    </div>
  );
};
