import React from 'react';
import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { PEN_COLORS, PEN_STROKE_WIDTHS } from './PdfAnnotationTypes';
import { cn } from '@/lib/utils';

interface PdfPenOptionsPanelProps {
  penColor: string;
  onSelectPenColor: (color: string) => void;
  penWidth: number;
  onSelectPenWidth: (width: number) => void;
}

/** Monochrome ink color, gliding thickness selector, and live curved stroke preview. */
export const PdfPenOptionsPanel: React.FC<PdfPenOptionsPanelProps> = ({
  penColor,
  onSelectPenColor,
  penWidth,
  onSelectPenWidth,
}) => {
  const activePenColor = PEN_COLORS.find((c) => c.hex === penColor) || PEN_COLORS[0];

  return (
    <div className="pt-2.5 space-y-3">
      <div>
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2">
          <span className="font-medium text-slate-600 dark:text-slate-300">Ink Color</span>
          <span>{activePenColor.name}</span>
        </div>
        <div className="flex items-center justify-between gap-1.5">
          {PEN_COLORS.map((c) => {
            const isSelected = penColor === c.hex;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectPenColor(c.hex)}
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
          <span className="font-medium text-slate-600 dark:text-slate-300">Thickness</span>
          <span className="font-mono">{penWidth}px</span>
        </div>
        <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-xl relative">
          {PEN_STROKE_WIDTHS.map((sw) => {
            const isSelected = penWidth === sw.width;
            return (
              <button
                key={sw.width}
                type="button"
                onClick={() => onSelectPenWidth(sw.width)}
                className={cn(
                  'relative py-1.5 px-1 rounded-lg flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer z-10',
                  isSelected ? 'text-on-surface font-semibold' : 'text-slate-500 hover:text-on-surface'
                )}
              >
                {isSelected && (
                  <motion.span
                    layoutId="pdf-pen-width-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white dark:bg-[#35353d] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none -z-10"
                  />
                )}
                <span
                  className="w-4 rounded-full transition-colors"
                  style={{
                    height: `${Math.min(sw.width, 4.5)}px`,
                    backgroundColor: isSelected ? penColor : '#94a3b8',
                  }}
                />
                <span className="text-[10px] leading-none">{sw.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live stroke preview on light paper surface so dark ink stays crisp in dark mode */}
      <div className="h-9 rounded-xl bg-[#f6f8fb] dark:bg-white/95 px-3 flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 180 28" className="w-full h-7 overflow-visible">
          <path
            d="M 8 18 Q 52 5, 90 14 T 172 11"
            fill="none"
            stroke={penColor}
            strokeWidth={penWidth}
            strokeLinecap="round"
            className="transition-all duration-150"
          />
        </svg>
      </div>
    </div>
  );
};
