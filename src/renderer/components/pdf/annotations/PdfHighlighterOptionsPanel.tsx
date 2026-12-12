import React from 'react';
import { Check } from 'lucide-react';
import { HIGHLIGHT_COLORS } from './PdfAnnotationTypes';
import { cn } from '@/lib/utils';

interface PdfHighlighterOptionsPanelProps {
  highlightColor: string;
  onSelectHighlightColor: (color: string) => void;
}

/** Soft borderless highlight color chips and translucent tint preview. */
export const PdfHighlighterOptionsPanel: React.FC<PdfHighlighterOptionsPanelProps> = ({
  highlightColor,
  onSelectHighlightColor,
}) => {
  const activeHighlight =
    HIGHLIGHT_COLORS.find((c) => c.color === highlightColor) || HIGHLIGHT_COLORS[0];

  return (
    <div className="pt-2.5 space-y-2.5">
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-medium text-slate-600 dark:text-slate-300">Highlight Color</span>
        <span>{activeHighlight.name}</span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {HIGHLIGHT_COLORS.map((c) => {
          const isSelected = highlightColor === c.color;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectHighlightColor(c.color)}
              className={cn(
                'h-7 rounded-xl flex items-center justify-center transition-all cursor-pointer',
                isSelected
                  ? 'scale-105 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.16)]'
                  : 'opacity-85 hover:opacity-100 hover:scale-105'
              )}
              style={{ backgroundColor: c.color }}
              title={c.name}
            >
              {isSelected ? (
                <Check className="w-3 h-3 stroke-[2.8]" style={{ color: c.solid }} />
              ) : (
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.solid }} />
              )}
            </button>
          );
        })}
      </div>

      {/* Live highlight stripe preview on light paper surface */}
      <div className="h-8 rounded-xl bg-[#f6f8fb] dark:bg-white/95 px-3 flex items-center justify-center">
        <span
          className="px-2 py-0.5 rounded-md text-[11px] font-medium text-[#141416] transition-colors duration-150"
          style={{ backgroundColor: activeHighlight.color }}
        >
          Highlighted text
        </span>
      </div>
    </div>
  );
};
