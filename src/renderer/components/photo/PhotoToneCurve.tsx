import React, { useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { PhotoAdjustments } from './engine/photoTypes';
import { DEFAULT_ADJUSTMENTS } from './engine/photoDefaults';

interface PhotoToneCurveProps {
  adjustments: PhotoAdjustments;
  disabled: boolean;
  onChange: (adj: PhotoAdjustments, commit: boolean) => void;
}

export const PhotoToneCurve: React.FC<PhotoToneCurveProps> = ({
  adjustments,
  disabled,
  onChange,
}) => {
  const draggingRef = useRef(false);

  const bOffset = ((adjustments.brightness - 100) / 100) * 20;
  const cBend = ((adjustments.contrast - 100) / 100) * 20;
  const cp1y = Math.max(8, Math.min(72, 60 - bOffset + cBend));
  const cp2y = Math.max(8, Math.min(72, 20 - bOffset - cBend));

  const updateFromPointer = (e: React.PointerEvent<SVGSVGElement>, commit: boolean) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onChange(
      {
        ...adjustments,
        brightness: Math.round(60 + (1 - ny) * 80),
        contrast: Math.round(60 + nx * 80),
      },
      commit
    );
  };

  return (
    <div className="rounded-xl bg-surface-container-low/75 dark:bg-surface-container/60 border border-outline-variant/20 dark:border-white/[0.06] p-2.5">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-medium uppercase tracking-wider text-outline">
          Tone Curve
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_ADJUSTMENTS }, true)}
            className="inline-flex items-center gap-1 text-[10px] text-outline hover:text-fuchsia-700 dark:hover:text-fuchsia-300 cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <svg
        viewBox="0 0 180 80"
        onPointerDown={(e) => {
          if (disabled) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          updateFromPointer(e, false);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateFromPointer(e, false);
        }}
        onPointerUp={(e) => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          updateFromPointer(e, true);
        }}
        className="w-full h-20 cursor-crosshair"
      >
        <defs>
          <linearGradient id="plumCurveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(192, 132, 252, 0.22)" />
            <stop offset="100%" stopColor="rgba(192, 132, 252, 0)" />
          </linearGradient>
        </defs>
        <line x1="0" y1="20" x2="180" y2="20" className="stroke-outline-variant/25 dark:stroke-white/[0.06]" strokeWidth="1" />
        <line x1="0" y1="40" x2="180" y2="40" className="stroke-outline-variant/25 dark:stroke-white/[0.06]" strokeWidth="1" />
        <line x1="0" y1="60" x2="180" y2="60" className="stroke-outline-variant/25 dark:stroke-white/[0.06]" strokeWidth="1" />
        <line x1="45" y1="0" x2="45" y2="80" className="stroke-outline-variant/25 dark:stroke-white/[0.06]" strokeWidth="1" />
        <line x1="90" y1="0" x2="90" y2="80" className="stroke-outline-variant/25 dark:stroke-white/[0.06]" strokeWidth="1" />
        <line x1="135" y1="0" x2="135" y2="80" className="stroke-outline-variant/25 dark:stroke-white/[0.06]" strokeWidth="1" />
        <line x1="4" y1="76" x2="176" y2="4" className="stroke-outline-variant/40 dark:stroke-white/[0.1]" strokeDasharray="3 3" strokeWidth="1" />
        <path d={`M 4 76 C 55 ${cp1y}, 125 ${cp2y}, 176 4 L 176 80 L 4 80 Z`} fill="url(#plumCurveFill)" />
        <path
          d={`M 4 76 C 55 ${cp1y}, 125 ${cp2y}, 176 4`}
          fill="none"
          className="stroke-fuchsia-700/80 dark:stroke-fuchsia-200"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="90" cy={(cp1y + cp2y) / 2} r="7" className="fill-fuchsia-400/20 dark:fill-fuchsia-300/20" />
        <circle cx="90" cy={(cp1y + cp2y) / 2} r="3" className="fill-fuchsia-700/90 dark:fill-fuchsia-200" />
      </svg>
    </div>
  );
};
