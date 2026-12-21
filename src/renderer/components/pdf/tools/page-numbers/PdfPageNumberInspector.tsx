import React from 'react';
import { Loader2 } from 'lucide-react';
import {
  PageNumberOptions,
  FORMAT_PRESETS,
  POSITION_GRID,
  PageNumberPosition,
} from './PdfPageNumberTypes';
import { PdfPageNumberStyleSection } from './PdfPageNumberStyleSection';
import { cn } from '@/lib/utils';

interface PdfPageNumberInspectorProps {
  options: PageNumberOptions;
  onChange: (options: PageNumberOptions) => void;
  totalPages: number;
  outputName: string;
  setOutputName: (name: string) => void;
  error: string | null;
  isProcessing: boolean;
  onApplyPageNumbers: () => void;
}

/** Monochrome right inspector for Page Numbers with visual 6-point placement & pinned Apply CTA. */
export const PdfPageNumberInspector: React.FC<PdfPageNumberInspectorProps> = ({
  options,
  onChange,
  totalPages,
  outputName,
  setOutputName,
  error,
  isProcessing,
  onApplyPageNumbers,
}) => {
  const update = (patch: Partial<PageNumberOptions>) => {
    onChange({ ...options, ...patch });
  };

  return (
    <aside className="w-80 border-l border-slate-900/[0.06] dark:border-white/[0.06] bg-surface-container-lowest dark:bg-[#242428] flex flex-col h-full select-none font-sans">
      <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
        {/* Visual 6-Zone Position Frame */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-on-surface">Position</label>
            <span className="text-[11px] text-slate-400 capitalize">
              {options.position.replace('-', ' ')}
            </span>
          </div>

          <div className="p-3 rounded-2xl bg-[#f6f8fb] dark:bg-[#1c1c20] space-y-4">
            <div className="grid grid-cols-3 gap-1.5">
              {POSITION_GRID.slice(0, 3).map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => update({ position: pos.id as PageNumberPosition })}
                  title={pos.label}
                  className={cn(
                    'h-8 rounded-lg text-[11px] font-medium transition-all cursor-pointer',
                    options.position === pos.id
                      ? 'bg-[#141416] text-white dark:bg-[#383842] dark:text-[#f4f4f6] font-semibold shadow-2xs dark:shadow-none'
                      : 'bg-white dark:bg-[#252529] text-slate-500 dark:text-slate-400 hover:text-on-surface dark:hover:bg-[#2f2f36]'
                  )}
                >
                  {pos.label.split(' ')[1]}
                </button>
              ))}
            </div>

            <div className="space-y-1 px-4 opacity-45">
              <div className="h-1 w-full rounded-full bg-slate-300 dark:bg-white/20" />
              <div className="h-1 w-4/5 rounded-full bg-slate-300 dark:bg-white/20" />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {POSITION_GRID.slice(3, 6).map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => update({ position: pos.id as PageNumberPosition })}
                  title={pos.label}
                  className={cn(
                    'h-8 rounded-lg text-[11px] font-medium transition-all cursor-pointer',
                    options.position === pos.id
                      ? 'bg-[#141416] text-white dark:bg-[#383842] dark:text-[#f4f4f6] font-semibold shadow-2xs dark:shadow-none'
                      : 'bg-white dark:bg-[#252529] text-slate-500 dark:text-slate-400 hover:text-on-surface dark:hover:bg-[#2f2f36]'
                  )}
                >
                  {pos.label.split(' ')[1]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="h-px bg-slate-900/[0.05] dark:bg-white/[0.06]" />

        {/* Number Format */}
        <div className="space-y-2.5">
          <label className="text-xs font-semibold text-on-surface block">Format</label>
          <div className="flex flex-wrap gap-1.5">
            {FORMAT_PRESETS.map((item) => (
              <button
                key={item.format}
                type="button"
                onClick={() => update({ format: item.format })}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer',
                  options.format === item.format
                    ? 'bg-[#141416] text-white dark:bg-[#383842] dark:text-[#f4f4f6] font-semibold'
                    : 'bg-[#f6f8fb] dark:bg-[#1c1c20] text-slate-600 dark:text-slate-300 hover:text-on-surface dark:hover:bg-[#2f2f36]'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={options.format}
            onChange={(e) => update({ format: e.target.value })}
            placeholder="Page {n} of {total}"
            className="w-full h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-mono text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
          />
          <p className="text-[11px] text-slate-400">
            Use {'{n}'} for page number and {'{total}'} for total ({totalPages}).
          </p>
        </div>

        <div className="h-px bg-slate-900/[0.05] dark:bg-white/[0.06]" />

        {/* Pages Scope */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-on-surface block">Pages</label>
          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
            {[
              { id: 'all' as const, label: 'All' },
              { id: 'skip-first' as const, label: 'Skip 1st' },
              { id: 'odd' as const, label: 'Odd' },
              { id: 'even' as const, label: 'Even' },
              { id: 'range' as const, label: 'Range' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => update({ pagesScope: item.id })}
                className={cn(
                  'flex-1 min-w-[46px] py-1 px-1.5 rounded-lg text-[11px] font-medium transition-all cursor-pointer text-center',
                  options.pagesScope === item.id
                    ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {options.pagesScope === 'range' && (
            <input
              type="text"
              value={options.customPages}
              onChange={(e) => update({ customPages: e.target.value })}
              placeholder="e.g. 2-5, 8"
              className="w-full h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-mono text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
            />
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="text-[11px] font-medium text-slate-400 block mb-1">Start at #</label>
              <input
                type="number"
                min={1}
                value={options.firstNumber}
                onChange={(e) => {
                  const parsed = parseInt(e.target.value, 10);
                  update({ firstNumber: Number.isNaN(parsed) ? 1 : Math.max(1, parsed) });
                }}
                className="w-full h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-mono text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium text-slate-400 block mb-1">Offset</label>
              <input
                type="number"
                value={options.startOffset}
                onChange={(e) => {
                  const parsed = parseInt(e.target.value, 10);
                  update({ startOffset: Number.isNaN(parsed) ? 0 : parsed });
                }}
                className="w-full h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-mono text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
              />
            </div>
          </div>
        </div>

        <div className="h-px bg-slate-900/[0.05] dark:bg-white/[0.06]" />

        <PdfPageNumberStyleSection options={options} onUpdate={update} />
      </div>

      {/* Pinned Save & Apply Dock */}
      <div className="p-4 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-surface-container-lowest dark:bg-[#242428] space-y-2.5 shrink-0">
        <div>
          <label className="text-[11px] font-medium text-slate-400 block mb-1">
            Output file name
          </label>
          <input
            type="text"
            value={outputName}
            onChange={(e) => setOutputName(e.target.value)}
            placeholder="Numbered_Document.pdf"
            className="w-full h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-medium text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
          />
        </div>

        {error && (
          <div className="px-3 py-2 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={totalPages === 0 || isProcessing}
          onClick={onApplyPageNumbers}
          className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 active:scale-[0.99]"
        >
          {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{isProcessing ? 'Adding Numbers...' : 'Add Page Numbers'}</span>
        </button>
      </div>
    </aside>
  );
};
