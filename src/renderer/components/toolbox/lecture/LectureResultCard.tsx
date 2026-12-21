import React from 'react';
import { ArrowUpRight, CheckCircle2, FolderOpen } from 'lucide-react';
import { BuildLecturePdfResult } from '@shared/types/toolbox';

interface LectureResultCardProps {
  result: BuildLecturePdfResult;
  onStartNew: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const LectureResultCard: React.FC<LectureResultCardProps> = ({ result, onStartNew }) => {
  if (!result.filePath) return null;

  return (
    <div className="flex-1 overflow-y-auto px-8 py-10 flex items-start justify-center">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_10px_30px_-10px_rgba(15,23,42,0.1)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] p-6 space-y-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 text-on-surface shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-on-surface truncate">
              {result.fileName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'} ·{' '}
              {formatBytes(result.fileSize)} · Saved in Solstice PDFs
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => window.solsticeAPI?.openToolWindow?.('pdf', result.filePath!)}
            className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Open in Solstice PDF</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => window.solsticeAPI?.revealInFolder?.(result.filePath!)}
            className="h-9 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-on-surface text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Show in Folder</span>
          </button>
          <button
            type="button"
            onClick={onStartNew}
            className="h-9 px-3.5 rounded-xl hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer ml-auto"
          >
            New Video
          </button>
        </div>
      </div>
    </div>
  );
};
