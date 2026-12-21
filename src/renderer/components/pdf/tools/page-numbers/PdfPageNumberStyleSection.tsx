import React from 'react';
import { PageNumberOptions, PAGE_NUMBER_COLORS, FONT_OPTIONS } from './PdfPageNumberTypes';
import { cn } from '@/lib/utils';

interface PdfPageNumberStyleSectionProps {
  options: PageNumberOptions;
  onUpdate: (patch: Partial<PageNumberOptions>) => void;
}

/** Monochrome font family, size, edge margin, and ink color controls. */
export const PdfPageNumberStyleSection: React.FC<PdfPageNumberStyleSectionProps> = ({
  options,
  onUpdate,
}) => {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label className="text-xs font-semibold text-on-surface block">Font</label>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
          {FONT_OPTIONS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onUpdate({ fontFamily: f.id })}
              style={{ fontFamily: f.family }}
              className={cn(
                'py-1.5 rounded-lg text-[11px] font-medium transition-all cursor-pointer text-center',
                options.fontFamily === f.id
                  ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                  : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
              )}
            >
              {f.label.replace('-Serif', '').replace('Monospace', 'Mono')}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-on-surface">Size</label>
          <span className="text-[11px] font-mono text-slate-500">{options.fontSize}pt</span>
        </div>
        <input
          type="range"
          min={8}
          max={18}
          value={options.fontSize}
          onChange={(e) => onUpdate({ fontSize: parseInt(e.target.value, 10) })}
          className="w-full accent-[#141416] dark:accent-[#e5c2ce] cursor-pointer h-1.5 bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-lg"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-on-surface">Edge Margin</label>
          <span className="text-[11px] font-mono text-slate-500">{options.margin}pt</span>
        </div>
        <input
          type="range"
          min={16}
          max={54}
          value={options.margin}
          onChange={(e) => onUpdate({ margin: parseInt(e.target.value, 10) })}
          className="w-full accent-[#141416] dark:accent-[#e5c2ce] cursor-pointer h-1.5 bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-lg"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-on-surface block mb-2">Color</label>
        <div className="flex items-center gap-2 flex-wrap">
          {PAGE_NUMBER_COLORS.map((c) => {
            const active = options.colorHex.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                onClick={() => onUpdate({ colorHex: c.hex })}
                className={cn(
                  'w-6 h-6 rounded-full transition-all cursor-pointer',
                  active
                    ? 'scale-110 ring-2 ring-offset-2 ring-[#141416] dark:ring-[#f4f4f6] dark:ring-offset-[#242428]'
                    : 'hover:scale-105 ring-1 ring-slate-900/10 dark:ring-white/10'
                )}
                style={{ backgroundColor: c.hex }}
                title={c.name}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};
