import React from 'react';
import { Scissors, X } from 'lucide-react';
import { SplitPartition, PartitionPalette } from './PdfSplitTypes';

interface PdfSplitCutLineProps {
  pageNumber: number;
  isCutBoundary: boolean;
  nextPartition?: SplitPartition;
  palette?: PartitionPalette;
  onSplitHere: (pageNumber: number) => void;
  onMergeSplit: (partitionId: string) => void;
}

export const PdfSplitCutLine: React.FC<PdfSplitCutLineProps> = ({
  pageNumber,
  isCutBoundary,
  nextPartition,
  palette,
  onSplitHere,
  onMergeSplit,
}) => {
  if (isCutBoundary && nextPartition) {
    return (
      <div className="flex flex-col items-center justify-center self-stretch px-1 select-none z-10 group">
        <div
          className={`flex flex-col items-center gap-1.5 py-3 px-1 rounded-2xl border ${
            palette ? `${palette.cardBorder} ${palette.cardBg}` : 'border-rose-200/70 dark:border-rose-800/50 bg-rose-50/40 dark:bg-rose-950/30'
          } shadow-xs transition-all`}
          title={`Split boundary between Page ${pageNumber} and Page ${pageNumber + 1}`}
        >
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-lowest/95 border border-outline-variant/30 shadow-2xs">
            <Scissors className="w-3 h-3 text-rose-500 dark:text-rose-400 shrink-0" />
            <span className="text-[10px] font-bold text-on-surface font-mono">
              {nextPartition.name}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMergeSplit(nextPartition.id);
            }}
            className="p-1 rounded-full bg-surface-container-lowest/90 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-on-surface-variant hover:text-rose-600 dark:hover:text-rose-300 border border-outline-variant/25 shadow-2xs transition-colors cursor-pointer"
            title={`Remove split (Merge ${nextPartition.name} with previous)`}
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onSplitHere(pageNumber)}
      className="group relative flex flex-col items-center justify-center self-stretch w-5 hover:w-10 px-0.5 transition-all duration-150 cursor-pointer select-none"
      title={`Click to split document after Page ${pageNumber}`}
    >
      {/* Invisible default / Visible on hover vertical dashed guide */}
      <div className="w-px h-44 border-r border-dashed border-outline-variant/40 group-hover:border-rose-400/80 transition-colors" />

      {/* Floating scissor button on hover */}
      <div className="absolute top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-150 transform group-hover:scale-105 flex items-center justify-center">
        <div className="px-2 py-1 rounded-xl bg-surface-container-lowest/95 backdrop-blur-md border border-rose-200/80 dark:border-rose-800/50 shadow-md flex items-center gap-1 text-[10px] font-semibold text-rose-700 dark:text-rose-300 whitespace-nowrap">
          <Scissors className="w-3 h-3 text-rose-500 dark:text-rose-400" />
          <span>Split</span>
        </div>
      </div>
    </div>
  );
};
