import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  FolderOpen,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import { GalleryProgressEvent } from '@shared/types/toolbox';
import { cn } from '@/lib/utils';

interface PhotoOptionsCardProps {
  itemCount: number;
  hasMore: boolean;
  outputFormat: 'original' | 'jpg' | 'png' | 'webp';
  createSubfolder: boolean;
  rangeInput: string;
  writeMetadata: boolean;
  moreOpen: boolean;
  outputDir: string;
  isDownloading: boolean;
  progress: GalleryProgressEvent | null;
  onChangeFormat: (f: 'original' | 'jpg' | 'png' | 'webp') => void;
  onChangeSubfolder: (v: boolean) => void;
  onChangeRange: (v: string) => void;
  onChangeMetadata: (v: boolean) => void;
  onToggleMore: () => void;
  onPickFolder: () => void;
  onStartDownload: () => void;
  onCancelDownload: () => void;
}

export const PhotoOptionsCard: React.FC<PhotoOptionsCardProps> = ({
  itemCount,
  hasMore,
  outputFormat,
  createSubfolder,
  rangeInput,
  writeMetadata,
  moreOpen,
  outputDir,
  isDownloading,
  progress,
  onChangeFormat,
  onChangeSubfolder,
  onChangeRange,
  onChangeMetadata,
  onToggleMore,
  onPickFolder,
  onStartDownload,
  onCancelDownload,
}) => {
  const segCls = (active: boolean) =>
    cn(
      'flex-1 h-8 px-2.5 rounded-lg text-[11.5px] font-medium transition-all cursor-pointer whitespace-nowrap',
      active
        ? 'bg-white dark:bg-[#32323a] text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none'
        : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
    );

  const countText = hasMore ? 'Photos' : itemCount === 1 ? 'Photo' : `${itemCount} Photos`;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-5 space-y-5">
      <div className={cn('grid grid-cols-1 gap-4', itemCount > 1 && 'sm:grid-cols-2')}>
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Image Format</label>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
            {[
              { id: 'original' as const, label: 'Original' },
              { id: 'jpg' as const, label: 'JPG' },
              { id: 'png' as const, label: 'PNG' },
              { id: 'webp' as const, label: 'WebP' },
            ].map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => onChangeFormat(fmt.id)}
                className={segCls(outputFormat === fmt.id)}
              >
                {fmt.label}
              </button>
            ))}
          </div>
        </div>

        {itemCount > 1 && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Organization</label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              <button
                type="button"
                onClick={() => onChangeSubfolder(true)}
                className={segCls(createSubfolder)}
              >
                Album Folder
              </button>
              <button
                type="button"
                onClick={() => onChangeSubfolder(false)}
                className={segCls(!createSubfolder)}
              >
                Direct in Folder
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-slate-900/[0.06] dark:border-white/[0.06] pt-3">
        <button
          type="button"
          onClick={onToggleMore}
          className="w-full flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface cursor-pointer py-1"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <span>More options</span>
          </span>
          {moreOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {moreOpen && (
          <div className="pt-4 space-y-4">
            {itemCount > 1 && (
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">
                  Photo Range (optional, e.g. 1-20)
                </label>
                <input
                  type="text"
                  value={rangeInput}
                  onChange={(e) => onChangeRange(e.target.value)}
                  placeholder="All photos"
                  className="w-full sm:w-64 h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
                />
              </div>
            )}

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={writeMetadata}
                onChange={(e) => onChangeMetadata(e.target.checked)}
                className="rounded accent-[#141416] dark:accent-[#6dc4a6]"
              />
              <span>Save post metadata (.json)</span>
            </label>
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
        {isDownloading ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-on-surface inline-flex items-center gap-2 min-w-0 truncate">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span className="truncate">{progress?.detail || 'Downloading photos...'}</span>
              </span>
              <button
                type="button"
                onClick={onCancelDownload}
                className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-[11px] font-medium text-on-surface cursor-pointer shrink-0"
              >
                Cancel
              </button>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#f6f8fb] dark:bg-[#1c1c20] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#141416] dark:bg-[#6dc4a6] transition-all duration-200"
                style={{ width: `${Math.max(4, progress?.percent ?? 4)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onPickFolder}
              className="h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-xs text-slate-600 dark:text-slate-300 hover:text-on-surface inline-flex items-center gap-2 max-w-[340px] cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{outputDir || 'Downloads/Solstice'}</span>
            </button>

            <button
              type="button"
              onClick={onStartDownload}
              className="h-9 px-5 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                Download {countText}
                {outputFormat !== 'original' ? ` (${outputFormat.toUpperCase()})` : ''}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
