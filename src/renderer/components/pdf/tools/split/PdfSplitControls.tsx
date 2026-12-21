import React from 'react';
import { Loader2, RotateCcw, Scissors } from 'lucide-react';
import { SplitMode } from './PdfSplitTypes';
import { cn } from '@/lib/utils';

interface PdfSplitControlsProps {
  mode: SplitMode;
  onSetMode: (mode: SplitMode) => void;
  totalPages: number;
  cutCount: number;
  outputCount: number;
  customRangeText: string;
  onCustomRangeChange: (val: string) => void;
  onApplyHalfSplit: () => void;
  onApplyIntervalCuts: (every: number) => void;
  onClearCuts: () => void;
  isProcessing: boolean;
  onSplit: () => void;
}

const MODE_OPTIONS: Array<{ id: SplitMode; label: string }> = [
  { id: 'cuts', label: 'Visual Cuts' },
  { id: 'custom', label: 'Pick Pages' },
  { id: 'every-page', label: 'Every Page' },
];

/** Unified floating Split dock keeping all controls simple, plain-English, and in one row. */
export const PdfSplitControls: React.FC<PdfSplitControlsProps> = ({
  mode,
  onSetMode,
  totalPages,
  cutCount,
  outputCount,
  customRangeText,
  onCustomRangeChange,
  onApplyHalfSplit,
  onApplyIntervalCuts,
  onClearCuts,
  isProcessing,
  onSplit,
}) => {
  const canSplit =
    totalPages > 0 &&
    !isProcessing &&
    (mode === 'every-page' ||
      (mode === 'cuts' && cutCount > 0) ||
      (mode === 'custom' && outputCount > 0));

  const ctaLabel = isProcessing
    ? 'Splitting...'
    : mode === 'every-page'
    ? `Split All ${totalPages} Pages`
    : mode === 'cuts'
    ? cutCount === 0
      ? 'Click between pages to cut'
      : `Split into ${outputCount} PDFs`
    : outputCount === 0
    ? 'Pick pages below'
    : `Extract ${outputCount} ${outputCount === 1 ? 'PDF' : 'PDFs'}`;

  return (
    <div className="sticky top-4 z-30 w-full max-w-6xl mx-auto px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#252529]/95 backdrop-blur-md border border-slate-900/[0.06] dark:border-transparent shadow-[0_8px_28px_-10px_rgba(15,23,42,0.10)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] flex flex-wrap items-center justify-between gap-3 select-none">
      {/* Left: 3-Way Simple Mode Switcher */}
      <div className="flex items-center p-0.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
        {MODE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSetMode(opt.id)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap',
              mode === opt.id
                ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                : 'text-slate-500 hover:text-on-surface font-medium'
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Right: Contextual Helpers + Primary Action */}
      <div className="flex items-center gap-2 flex-wrap">
        {mode === 'cuts' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onApplyHalfSplit}
              disabled={totalPages < 2}
              className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer disabled:opacity-40"
            >
              Split in Half
            </button>
            {totalPages > 2 && (
              <button
                type="button"
                onClick={() => onApplyIntervalCuts(2)}
                className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                Every 2p
              </button>
            )}
            {totalPages > 5 && (
              <button
                type="button"
                onClick={() => onApplyIntervalCuts(5)}
                className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                Every 5p
              </button>
            )}
            {cutCount > 0 && (
              <button
                type="button"
                onClick={onClearCuts}
                className="h-8 px-2 rounded-xl text-xs font-medium text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.05] inline-flex items-center gap-1 cursor-pointer transition-colors"
                title="Remove all cuts"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}
          </div>
        )}

        {mode === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customRangeText}
              onChange={(e) => onCustomRangeChange(e.target.value)}
              placeholder="e.g. 1-3, 5, 8"
              className="h-8 w-40 sm:w-48 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-mono text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
            />
            {customRangeText && (
              <button
                type="button"
                onClick={() => onCustomRangeChange('')}
                className="h-8 px-2 rounded-xl text-xs font-medium text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.05] cursor-pointer transition-colors"
              >
                Clear
              </button>
            )}
          </div>
        )}

        {mode === 'every-page' && (
          <span className="text-xs text-slate-500 dark:text-slate-400 px-2">
            1 PDF file per page ({totalPages} total)
          </span>
        )}

        <div className="h-4 w-px bg-slate-900/[0.08] dark:bg-white/[0.08] mx-0.5 hidden sm:block" />

        <button
          type="button"
          disabled={!canSplit}
          onClick={onSplit}
          className="h-8 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
        >
          {isProcessing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Scissors className="w-3.5 h-3.5" />
          )}
          <span>{ctaLabel}</span>
        </button>
      </div>
    </div>
  );
};
