import React from 'react';
import { Loader2, Square } from 'lucide-react';

interface RecipeRunProgressDockProps {
  detail: string;
  percent: number | null;
  onCancel: () => void;
}

export const RecipeRunProgressDock: React.FC<RecipeRunProgressDockProps> = ({
  detail,
  percent,
  onCancel,
}) => {
  const clamped =
    typeof percent === 'number' ? Math.max(4, Math.min(100, Math.round(percent))) : null;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 w-[380px] max-w-[calc(100%-12rem)] rounded-2xl bg-white/95 dark:bg-[#27272d]/95 backdrop-blur-xl border border-slate-900/[0.08] dark:border-transparent shadow-[0_14px_38px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.62)] px-3.5 py-2.5 space-y-2"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Loader2 className="h-3.5 w-3.5 text-[#141416] dark:text-[#baa4eb] animate-spin shrink-0" />
          <span className="text-[12px] font-medium text-[#141416] dark:text-[#f2f2f6] truncate">
            {detail || 'Running recipe...'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {clamped !== null && (
            <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-[#9c9caa]">
              {clamped}%
            </span>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] hover:bg-rose-50 dark:bg-[#32323a] dark:hover:bg-rose-500/20 text-[11px] font-medium text-slate-700 hover:text-rose-600 dark:text-[#d8d8e2] dark:hover:text-rose-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
            <span>Cancel</span>
          </button>
        </div>
      </div>

      <div className="h-1.5 w-full rounded-full bg-slate-900/[0.07] dark:bg-white/[0.08] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#141416] dark:bg-[#baa4eb] transition-[width] duration-200 ease-out"
          style={{ width: `${clamped ?? 16}%` }}
        />
      </div>
    </div>
  );
};
