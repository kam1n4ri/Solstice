import React from 'react';
import { CheckCircle2, FolderOpen, Play } from 'lucide-react';
import { DownloadMediaResult } from '@shared/types/toolbox';

interface DownloaderResultCardProps {
  result: DownloadMediaResult;
  outputDir: string;
  onReset: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const DownloaderResultCard: React.FC<DownloaderResultCardProps> = ({
  result,
  outputDir,
  onReset,
}) => (
  <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_10px_28px_-12px_rgba(15,23,42,0.1)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] p-5 space-y-4">
    <div className="flex items-start gap-3">
      <CheckCircle2 className="h-5 w-5 text-on-surface shrink-0 mt-0.5" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-on-surface">
          {result.files.length > 1
            ? `Downloaded ${result.files.length} files`
            : result.files[0]?.title || 'Download complete'}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
          Saved directly to {outputDir}
          {result.files[0]?.fileSize ? ` · ${formatBytes(result.files[0].fileSize)}` : ''}
        </p>
      </div>
    </div>

    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
      {result.files[0] && (
        <>
          <button
            type="button"
            onClick={() =>
              void window.solsticeAPI?.toolboxOpenOutputFile?.(result.files[0].filePath)
            }
            className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>Open File</span>
          </button>
          <button
            type="button"
            onClick={() => void window.solsticeAPI?.revealInFolder?.(result.files[0].filePath)}
            className="h-9 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-on-surface text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Show in Folder</span>
          </button>
        </>
      )}
      <button
        type="button"
        onClick={onReset}
        className="h-9 px-3.5 rounded-xl hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer ml-auto"
      >
        Download Another
      </button>
    </div>
  </div>
);
