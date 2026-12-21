import React from 'react';
import { Image as ImageIcon, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PdfToImagesControlsProps {
  totalPages: number;
  selectedCount: number;
  format: 'png' | 'jpeg';
  setFormat: (fmt: 'png' | 'jpeg') => void;
  scaleFactor: number;
  setScaleFactor: (factor: number) => void;
  isProcessing: boolean;
  progressMsg: string;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onConvert: () => void;
  onCancelConvert: () => void;
}

const QUALITY_OPTIONS = [
  { value: 1.5, label: '150 DPI' },
  { value: 2.0, label: '300 DPI' },
  { value: 3.0, label: '450 DPI' },
];

/** Unified floating dock for choosing pages, image format, and resolution. */
export const PdfToImagesControls: React.FC<PdfToImagesControlsProps> = ({
  totalPages,
  selectedCount,
  format,
  setFormat,
  scaleFactor,
  setScaleFactor,
  isProcessing,
  progressMsg,
  onSelectAll,
  onClearSelection,
  onConvert,
  onCancelConvert,
}) => {
  const allSelected = totalPages > 0 && selectedCount === totalPages;

  return (
    <div className="sticky top-4 z-30 w-full max-w-6xl mx-auto px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#252529]/95 backdrop-blur-md border border-slate-900/[0.06] dark:border-transparent shadow-[0_8px_28px_-10px_rgba(15,23,42,0.10)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] flex flex-wrap items-center justify-between gap-3 select-none">
      {/* Left: Page Selection Summary */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="px-2 text-xs font-semibold text-on-surface">
          {selectedCount} of {totalPages} {totalPages === 1 ? 'page' : 'pages'}
        </span>

        {totalPages > 1 && (
          <button
            type="button"
            disabled={isProcessing}
            onClick={allSelected ? onClearSelection : onSelectAll}
            className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] disabled:opacity-40 cursor-pointer transition-colors"
          >
            {allSelected ? 'Clear selection' : 'Select all'}
          </button>
        )}
      </div>

      {/* Right: Format + DPI Segmented Controls + Export CTA */}
      <div className="flex items-center gap-2.5 flex-wrap justify-end">
        {/* Format Segmented Toggle */}
        <div className="flex items-center p-0.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
          {[
            { id: 'png' as const, label: 'PNG' },
            { id: 'jpeg' as const, label: 'JPEG' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={isProcessing}
              onClick={() => setFormat(opt.id)}
              className={cn(
                'px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer disabled:opacity-50',
                format === opt.id
                  ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                  : 'text-slate-500 hover:text-on-surface'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* DPI Segmented Toggle */}
        <div className="flex items-center p-0.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
          {QUALITY_OPTIONS.map((q) => (
            <button
              key={q.value}
              type="button"
              disabled={isProcessing}
              onClick={() => setScaleFactor(q.value)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer disabled:opacity-50',
                scaleFactor === q.value
                  ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                  : 'text-slate-500 hover:text-on-surface'
              )}
            >
              {q.label}
            </button>
          ))}
        </div>

        {isProcessing ? (
          <div className="flex items-center gap-1.5">
            <div className="h-8 px-3 rounded-xl bg-[#fae0e7]/80 dark:bg-[#442b35] text-[#141416] dark:text-[#f8dce5] text-xs font-medium inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{progressMsg || 'Rendering...'}</span>
            </div>
            <button
              type="button"
              onClick={onCancelConvert}
              title="Cancel export"
              className="h-8 w-8 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] hover:bg-slate-200/70 dark:hover:bg-[#3b3b44] text-slate-600 dark:text-[#d4d4dc] flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={onConvert}
            className="h-8 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 active:scale-[0.98]"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>
              Export {selectedCount} {selectedCount === 1 ? 'Image' : 'Images'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
