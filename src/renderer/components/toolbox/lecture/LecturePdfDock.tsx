import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LecturePdfDockProps {
  outputName: string;
  pickedCount: number;
  fitMode: 'original' | 'a4-contain';
  makeSearchable: boolean;
  isBuilding: boolean;
  onChangeOutputName: (name: string) => void;
  onChangeFitMode: (mode: 'original' | 'a4-contain') => void;
  onChangeSearchable: (val: boolean) => void;
  onBuildPdf: () => void;
}

export const LecturePdfDock: React.FC<LecturePdfDockProps> = ({
  outputName,
  pickedCount,
  fitMode,
  makeSearchable,
  isBuilding,
  onChangeOutputName,
  onChangeFitMode,
  onChangeSearchable,
  onBuildPdf,
}) => (
  <div className="pointer-events-none fixed bottom-5 left-0 right-0 flex justify-center px-6 z-20">
    <div className="pointer-events-auto max-w-4xl w-full rounded-2xl bg-white dark:bg-[#252529]/95 backdrop-blur-xl border border-slate-900/[0.08] dark:border-transparent shadow-[0_14px_40px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.6)] px-4 py-3 flex flex-wrap items-center gap-3">
      <input
        type="text"
        value={outputName}
        onChange={(e) => onChangeOutputName(e.target.value)}
        placeholder="PDF file name..."
        className="flex-1 min-w-[160px] h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs font-medium text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
      />

      <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
        {pickedCount} {pickedCount === 1 ? 'page' : 'pages'} picked
      </span>

      <div className="inline-flex items-center bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-xl p-0.5">
        {[
          { id: 'original' as const, label: 'Exact Fit' },
          { id: 'a4-contain' as const, label: 'A4' },
        ].map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChangeFitMode(opt.id)}
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer',
              fitMode === opt.id
                ? 'bg-white dark:bg-[#32323a] text-[#141416] dark:text-[#f2f2f6] shadow-sm dark:shadow-none'
                : 'text-slate-500 dark:text-slate-400'
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <label className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={makeSearchable}
          onChange={(e) => onChangeSearchable(e.target.checked)}
          className="rounded accent-[#141416] dark:accent-[#6dc4a6]"
        />
        <span>OCR Text</span>
      </label>

      <button
        type="button"
        disabled={pickedCount === 0 || isBuilding}
        onClick={onBuildPdf}
        className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white disabled:opacity-40 text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
      >
        {isBuilding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        <span>{isBuilding ? 'Building PDF...' : 'Build PDF'}</span>
      </button>
    </div>
  </div>
);
