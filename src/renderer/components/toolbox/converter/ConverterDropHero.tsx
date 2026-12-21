import React from 'react';
import { ArrowRightLeft, FolderInput, FolderOpen, Loader2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ConverterDropHeroProps {
  isDragging: boolean;
  isInspecting: boolean;
  outputDir: string;
  errorMsg: string | null;
  onPickFiles: () => void;
  onPickFolder: () => void;
  onPickOutputDir: () => void;
}

export const ConverterDropHero: React.FC<ConverterDropHeroProps> = ({
  isDragging,
  isInspecting,
  outputDir,
  errorMsg,
  onPickFiles,
  onPickFolder,
  onPickOutputDir,
}) => (
  <div className="space-y-4">
    <div
      className={cn(
        'solstice-stage-sage rounded-2xl p-8 sm:p-10 text-center space-y-5 transition-all bg-[linear-gradient(155deg,#edf8f4_0%,#dcf2ea_50%,#c7e8dc_100%)] dark:bg-[linear-gradient(155deg,#1d2d26_0%,#192620_52%,#141f1a_100%)] dark:shadow-[0_14px_36px_-12px_rgba(0,0,0,0.52)]',
        isDragging && 'scale-[1.01] ring-2 ring-[#141416]/25 dark:ring-white/30'
      )}
    >
      <div className="h-12 w-12 rounded-2xl bg-white/85 dark:bg-white/[0.10] text-[#141416] dark:text-[#f5f5f7] flex items-center justify-center mx-auto shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
        {isInspecting ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <ArrowRightLeft className="h-5 w-5" />
        )}
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="text-[18px] font-semibold text-[#141416] dark:text-[#f5f5f7] tracking-[-0.02em]">
          {isDragging ? 'Drop files or a folder to convert' : 'Drop images, videos, or audio'}
        </h2>
        <p className="text-xs text-slate-600 dark:text-[#f5f5f7]/75 leading-relaxed">
          Convert PNG, JPG, WebP, TIFF, BMP, MP4, MKV, WebM, GIF, MP3, WAV, FLAC, and M4A completely offline — originals are never changed.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          type="button"
          disabled={isInspecting}
          onClick={onPickFiles}
          className="h-10 px-5 rounded-xl bg-white/95 hover:bg-white dark:bg-[#f2f2f6] dark:hover:bg-white text-[#141416] text-xs font-medium inline-flex items-center gap-2 shadow-[0_2px_10px_rgba(15,23,42,0.08)] cursor-pointer transition-colors"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>Choose Files</span>
        </button>

        <button
          type="button"
          disabled={isInspecting}
          onClick={onPickFolder}
          className="h-10 px-4 rounded-xl bg-white/55 hover:bg-white/85 dark:bg-white/[0.10] dark:hover:bg-white/[0.16] text-[#141416] dark:text-[#f5f5f7] text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <FolderInput className="h-3.5 w-3.5" />
          <span>Choose Folder</span>
        </button>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-[#f5f5f7]/65">
        {isInspecting
          ? 'Reading file details...'
          : 'Supports single files or entire folders · Fast lossless PNG & FFmpeg built in'}
      </p>
    </div>

    {errorMsg && (
      <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">
        {errorMsg}
      </div>
    )}

    <div className="flex items-center justify-between px-2 text-[11.5px] text-slate-500 dark:text-slate-400">
      <span className="inline-flex items-center gap-1.5 truncate">
        <FolderOpen className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        <span className="truncate">Saves to {outputDir || 'Downloads/Solstice'}</span>
      </span>
      <button
        type="button"
        onClick={onPickOutputDir}
        className="text-on-surface font-medium hover:underline cursor-pointer shrink-0 ml-3"
      >
        Change
      </button>
    </div>
  </div>
);
