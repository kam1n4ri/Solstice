import React from 'react';
import { Scissors, X } from 'lucide-react';

interface PdfSplitCutLineProps {
  pageNumber: number;
  isCut: boolean;
  partNumber?: number;
  onToggleCut: (pageNumber: number) => void;
}

/** Clean monochrome scissor divider between pages to add or remove a split cut. */
export const PdfSplitCutLine: React.FC<PdfSplitCutLineProps> = ({
  pageNumber,
  isCut,
  partNumber,
  onToggleCut,
}) => {
  if (isCut) {
    return (
      <button
        type="button"
        onClick={() => onToggleCut(pageNumber)}
        className="group relative flex flex-col items-center justify-center self-stretch w-8 px-1 cursor-pointer select-none"
        title={`Remove split between Page ${pageNumber} and Page ${pageNumber + 1}`}
      >
        <div className="w-px h-44 border-r-2 border-dashed border-[#141416]/45 dark:border-white/40 group-hover:border-rose-500 transition-colors" />
        <div className="absolute top-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
          <span className="w-7 h-7 rounded-full bg-[#141416] dark:bg-white text-white dark:text-[#141416] shadow-md flex items-center justify-center transition-transform group-hover:scale-105">
            <Scissors className="w-3.5 h-3.5 group-hover:hidden" />
            <X className="w-3.5 h-3.5 hidden group-hover:block" />
          </span>
          {partNumber && (
            <span className="px-1.5 py-0.5 rounded-md bg-white/95 dark:bg-[#242730] border border-slate-900/[0.08] text-[9.5px] font-medium text-slate-600 dark:text-slate-300 shadow-2xs whitespace-nowrap">
              Part {partNumber}
            </span>
          )}
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onToggleCut(pageNumber)}
      className="group relative flex flex-col items-center justify-center self-stretch w-4 hover:w-8 transition-all duration-150 cursor-pointer select-none"
      title={`Split after Page ${pageNumber}`}
    >
      <div className="w-px h-40 border-r border-dashed border-transparent group-hover:border-slate-400/70 transition-colors" />
      <span className="absolute top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white dark:bg-[#242730] border border-slate-900/[0.1] shadow-sm text-slate-600 dark:text-slate-300 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100">
        <Scissors className="w-3 h-3" />
      </span>
    </button>
  );
};
