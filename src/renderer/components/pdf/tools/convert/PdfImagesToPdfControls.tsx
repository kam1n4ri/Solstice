import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowUpDown,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { FitMode, Orientation } from './PdfConvertTypes';
import { cn } from '@/lib/utils';

interface PdfImagesToPdfControlsProps {
  imageCount: number;
  fitMode: FitMode;
  setFitMode: (mode: FitMode) => void;
  orientation: Orientation;
  setOrientation: (o: Orientation) => void;
  margin: number;
  setMargin: (m: number) => void;
  outputName: string;
  setOutputName: (name: string) => void;
  isProcessing: boolean;
  onSortByName: () => void;
  onReverseOrder: () => void;
  onClear: () => void;
  onConvert: () => void;
}

/** Clean floating dock with a custom Page Setup popover (zero native dropdowns) and Create CTA. */
export const PdfImagesToPdfControls: React.FC<PdfImagesToPdfControlsProps> = ({
  imageCount,
  fitMode,
  setFitMode,
  orientation,
  setOrientation,
  margin,
  setMargin,
  outputName,
  setOutputName,
  isProcessing,
  onSortByName,
  onReverseOrder,
  onClear,
  onConvert,
}) => {
  const [setupOpen, setSetupOpen] = useState(false);
  const setupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!setupOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (setupRef.current && !setupRef.current.contains(e.target as Node)) {
        setSetupOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setSetupOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [setupOpen]);

  const sizeSummary = fitMode === 'original' ? 'Original' : 'A4';
  const orientSummary =
    fitMode === 'original'
      ? ''
      : orientation === 'auto'
      ? ' · Auto'
      : orientation === 'portrait'
      ? ' · Portrait'
      : ' · Landscape';

  return (
    <div className="sticky top-4 z-30 w-full max-w-6xl mx-auto px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#252529]/95 backdrop-blur-md border border-slate-900/[0.06] dark:border-transparent shadow-[0_8px_28px_-10px_rgba(15,23,42,0.10)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] flex flex-wrap items-center justify-between gap-3 select-none">
      {/* Left: Queue Summary & Quick Sort */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="px-2 text-xs font-semibold text-on-surface">
          {imageCount} {imageCount === 1 ? 'image' : 'images'}
        </span>

        {imageCount > 1 && (
          <>
            <button
              type="button"
              onClick={onSortByName}
              className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Sort images by filename"
            >
              <ArrowDownAZ className="w-3.5 h-3.5 text-slate-400" />
              <span>Sort A–Z</span>
            </button>
            <button
              type="button"
              onClick={onReverseOrder}
              className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Reverse image order"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <span>Reverse</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onClear}
          className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3 h-3 text-slate-400" />
          <span>Clear</span>
        </button>
      </div>

      {/* Right: Page Setup Popover + Filename + Create CTA */}
      <div className="flex items-center gap-2 flex-wrap justify-end">
        <div ref={setupRef} className="relative">
          <button
            type="button"
            onClick={() => setSetupOpen((v) => !v)}
            className={cn(
              'h-8 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer',
              setupOpen
                ? 'bg-[#141416] text-white dark:bg-[#f2f2f6] dark:text-[#141416]'
                : 'bg-[#f6f8fb] dark:bg-[#2e2e34] border border-slate-900/[0.06] dark:border-transparent text-on-surface hover:bg-slate-200/60 dark:hover:bg-[#383842]'
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Page: {sizeSummary}{orientSummary}</span>
          </button>

          {setupOpen && (
            <div className="absolute right-0 top-10 z-40 w-72 p-4 rounded-2xl bg-white dark:bg-[#28282d] border border-slate-900/[0.08] dark:border-transparent shadow-[0_14px_34px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.58)] space-y-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-[#9696a2]">
                  Page Size
                </p>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                  {[
                    { id: 'a4-contain' as FitMode, label: 'Fit A4' },
                    { id: 'original' as FitMode, label: 'Original Size' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFitMode(opt.id)}
                      className={cn(
                        'py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer',
                        fitMode === opt.id
                          ? 'bg-white dark:bg-[#35353d] text-on-surface shadow-2xs dark:shadow-none font-semibold'
                          : 'text-slate-500 hover:text-on-surface'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {fitMode !== 'original' && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-[#9696a2]">
                    Orientation
                  </p>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                    {[
                      { id: 'auto' as Orientation, label: 'Auto' },
                      { id: 'portrait' as Orientation, label: 'Portrait' },
                      { id: 'landscape' as Orientation, label: 'Landscape' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setOrientation(opt.id)}
                        className={cn(
                          'py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer',
                          orientation === opt.id
                            ? 'bg-white dark:bg-[#35353d] text-on-surface shadow-2xs dark:shadow-none font-semibold'
                            : 'text-slate-500 hover:text-on-surface'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-[#9696a2]">
                  Margins
                </p>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                  {[
                    { value: 0, label: 'None' },
                    { value: 18, label: 'Normal' },
                    { value: 36, label: 'Wide' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMargin(opt.value)}
                      className={cn(
                        'py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer',
                        margin === opt.value
                          ? 'bg-white dark:bg-[#35353d] text-on-surface shadow-2xs dark:shadow-none font-semibold'
                          : 'text-slate-500 hover:text-on-surface'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <input
          type="text"
          value={outputName}
          onChange={(e) => setOutputName(e.target.value)}
          placeholder="Images_Document.pdf"
          className="h-8 w-40 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-medium text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227]"
        />

        <button
          type="button"
          disabled={imageCount === 0 || isProcessing}
          onClick={onConvert}
          className="h-8 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 active:scale-[0.98]"
        >
          {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{isProcessing ? 'Creating...' : 'Create PDF'}</span>
        </button>
      </div>
    </div>
  );
};
