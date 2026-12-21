import React from 'react';
import { ArrowUpRight, CheckCircle2, FolderOpen, RotateCcw } from 'lucide-react';
import { FileConvertResult } from '@shared/types/toolbox';

interface ConverterResultCardProps {
  result: FileConvertResult;
  targetFormat: string;
  onConvertMore: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ConverterResultCard: React.FC<ConverterResultCardProps> = ({
  result,
  targetFormat,
  onConvertMore,
}) => {
  const isSingleImage =
    result.fileCount === 1 && result.outputKind === 'image' && Boolean(result.firstFilePath);

  return (
    <section className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-7 text-center space-y-5">
      <div className="h-12 w-12 rounded-2xl bg-[#edf8f4] dark:bg-[#1d2d26] text-[#2c6b57] dark:text-[#6dc4a6] flex items-center justify-center mx-auto">
        <CheckCircle2 className="h-6 w-6" />
      </div>

      <div className="space-y-1">
        <h2 className="text-[17px] font-semibold text-on-surface tracking-[-0.015em]">
          Converted {result.fileCount} {result.fileCount === 1 ? 'file' : 'files'} to{' '}
          {targetFormat.toUpperCase()}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {formatSize(result.totalBytes)} saved cleanly to {result.savedDir}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {(result.firstFilePath || result.savedDir) && (
          <button
            type="button"
            onClick={() =>
              void window.solsticeAPI?.revealInFolder?.(
                result.firstFilePath || result.savedDir || ''
              )
            }
            className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Show in Folder</span>
          </button>
        )}

        {isSingleImage && result.firstFilePath && (
          <button
            type="button"
            onClick={() =>
              void window.solsticeAPI?.openToolWindow?.('photo', result.firstFilePath!)
            }
            className="h-9 px-4 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-on-surface text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Open in Photo</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onConvertMore}
          className="h-9 px-4 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-on-surface text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Convert More</span>
        </button>
      </div>
    </section>
  );
};
