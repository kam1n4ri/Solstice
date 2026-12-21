import React from 'react';
import { RotateCw } from 'lucide-react';
import { SNAP_ANGLES } from './PdfWatermarkTypes';
import { cn } from '@/lib/utils';

interface PdfWatermarkRotationSectionProps {
  rotation: number;
  onChangeRotation: (angle: number) => void;
}

const SNAP_THRESHOLD_DEGREES = 3;

/** Monochrome angle slider with subtle soft-snap quick presets. */
export const PdfWatermarkRotationSection: React.FC<PdfWatermarkRotationSectionProps> = ({
  rotation,
  onChangeRotation,
}) => {
  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = parseInt(e.target.value, 10);
    for (const snap of SNAP_ANGLES) {
      if (Math.abs(raw - snap) <= SNAP_THRESHOLD_DEGREES) {
        onChangeRotation(snap);
        return;
      }
    }
    onChangeRotation(raw);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
          <RotateCw className="w-3.5 h-3.5 text-slate-400" />
          <span>Angle</span>
        </label>
        <span className="text-[11px] font-mono text-slate-500">
          {rotation > 0 ? `+${rotation}°` : `${rotation}°`}
        </span>
      </div>

      <input
        type="range"
        min={-180}
        max={180}
        step={1}
        value={rotation}
        onChange={handleSliderChange}
        className="w-full accent-[#141416] dark:accent-[#e5c2ce] cursor-pointer h-1.5 bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-lg"
      />

      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
        {[
          { label: '-45°', value: -45 },
          { label: '0°', value: 0 },
          { label: '45°', value: 45 },
          { label: '90°', value: 90 },
        ].map((item) => {
          const isSelected = rotation === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => onChangeRotation(item.value)}
              className={cn(
                'py-1 text-[11px] font-medium rounded-lg transition-all cursor-pointer text-center',
                isSelected
                  ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                  : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
