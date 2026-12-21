import React from 'react';
import {
  ArrowRightLeft,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Music,
  Plus,
  X,
} from 'lucide-react';
import {
  ConverterFileKind,
  ConvertFileItem,
  FileConvertProgressEvent,
} from '@shared/types/toolbox';
import { cn } from '@/lib/utils';

interface ConverterOptionsCardProps {
  items: ConvertFileItem[];
  activeKind: ConverterFileKind;
  matchingCount: number;
  skippedCount: number;
  targetFormat: string;
  quality: number;
  resizeMode: 'original' | 'max';
  maxDim: number;
  createSubfolder: boolean;
  outputDir: string;
  isConverting: boolean;
  progress: FileConvertProgressEvent | null;
  errorMsg: string | null;
  onSelectFormat: (fmt: string) => void;
  onChangeQuality: (q: number) => void;
  onChangeResizeMode: (m: 'original' | 'max') => void;
  onChangeMaxDim: (dim: number) => void;
  onToggleSubfolder: (v: boolean) => void;
  onPickOutputDir: () => void;
  onAddMoreFiles: () => void;
  onRemoveItem: (path: string) => void;
  onClearAll: () => void;
  onStartConvert: () => void;
  onCancelConvert: () => void;
}

const IMAGE_FORMATS = [
  { id: 'png', label: 'PNG', hint: 'Lossless' },
  { id: 'jpg', label: 'JPG', hint: 'Compact' },
  { id: 'webp', label: 'WebP', hint: 'Lossless' },
  { id: 'tiff', label: 'TIFF', hint: 'Print' },
  { id: 'bmp', label: 'BMP', hint: 'Raw' },
];

const VIDEO_FORMATS = [
  { id: 'mp4', label: 'MP4', hint: 'Universal' },
  { id: 'mkv', label: 'MKV', hint: 'HD' },
  { id: 'webm', label: 'WebM', hint: 'Web' },
  { id: 'gif', label: 'GIF', hint: 'Clip' },
];

const AUDIO_FORMATS = [
  { id: 'mp3', label: 'MP3', hint: 'Standard' },
  { id: 'wav', label: 'WAV', hint: 'Lossless' },
  { id: 'flac', label: 'FLAC', hint: 'Lossless' },
  { id: 'm4a', label: 'M4A', hint: 'AAC' },
  { id: 'ogg', label: 'OGG', hint: 'Opus' },
];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ConverterOptionsCard: React.FC<ConverterOptionsCardProps> = ({
  items,
  activeKind,
  matchingCount,
  skippedCount,
  targetFormat,
  quality,
  resizeMode,
  maxDim,
  createSubfolder,
  outputDir,
  isConverting,
  progress,
  errorMsg,
  onSelectFormat,
  onChangeQuality,
  onChangeResizeMode,
  onChangeMaxDim,
  onToggleSubfolder,
  onPickOutputDir,
  onAddMoreFiles,
  onRemoveItem,
  onClearAll,
  onStartConvert,
  onCancelConvert,
}) => {
  const segBtn = (active: boolean) =>
    cn(
      'h-9 px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5',
      active
        ? 'bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416]'
        : 'bg-[#f6f8fb] dark:bg-[#1c1c20] text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.06] dark:hover:bg-[#2e2e34]'
    );

  return (
    <div className="space-y-4">
      {/* Queued Files Card */}
      <section className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[14px] font-semibold text-on-surface">Queued Files</h2>
            <span className="text-xs text-slate-400 dark:text-slate-500">{items.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isConverting}
              onClick={onAddMoreFiles}
              className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-[11px] font-medium text-on-surface inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
            >
              <Plus className="h-3 w-3" />
              <span>Add Files</span>
            </button>
            <button
              type="button"
              disabled={isConverting}
              onClick={onClearAll}
              className="h-7 px-2.5 rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-on-surface cursor-pointer disabled:opacity-45"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
          {items.map((item) => {
            const Icon =
              item.kind === 'image' ? ImageIcon : item.kind === 'video' ? Film : Music;
            return (
              <div
                key={item.path}
                className="flex items-center gap-3 px-3 py-2 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]"
              >
                <Icon className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-on-surface truncate">{item.fileName}</p>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                    {[
                      item.ext.toUpperCase(),
                      item.width && item.height ? `${item.width} × ${item.height}` : null,
                      formatSize(item.fileSize),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isConverting}
                  onClick={() => onRemoveItem(item.path)}
                  aria-label={`Remove ${item.fileName}`}
                  className="h-6 w-6 rounded-lg hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-slate-400 hover:text-on-surface inline-flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-40"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {skippedCount > 0 && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Converting {matchingCount} compatible {matchingCount === 1 ? 'file' : 'files'} ({skippedCount} other file{' '}
            {skippedCount === 1 ? 'type' : 'types'} in the list will be skipped).
          </p>
        )}
      </section>

      {/* Output Format & Resize Card */}
      <section className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-5 space-y-5">
        {activeKind === 'image' && (
          <>
            <div className="space-y-2">
              <label className="text-xs font-medium text-on-surface">Convert Images To</label>
              <div className="grid grid-cols-5 gap-2">
                {IMAGE_FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    disabled={isConverting}
                    onClick={() => onSelectFormat(fmt.id)}
                    className={segBtn(targetFormat === fmt.id)}
                  >
                    <span>{fmt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {targetFormat === 'jpg' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">JPEG Quality</span>
                  <span className="tabular-nums font-medium text-on-surface">{quality}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={100}
                  disabled={isConverting}
                  value={quality}
                  onChange={(e) => onChangeQuality(Number(e.target.value))}
                  className="w-full accent-[#141416] dark:accent-[#6dc4a6] cursor-pointer"
                />
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-medium text-on-surface">Image Size</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isConverting}
                  onClick={() => onChangeResizeMode('original')}
                  className={segBtn(resizeMode === 'original')}
                >
                  Keep Original Size
                </button>
                <button
                  type="button"
                  disabled={isConverting}
                  onClick={() => onChangeResizeMode('max')}
                  className={segBtn(resizeMode === 'max')}
                >
                  Fit Max Edge
                </button>
              </div>
              {resizeMode === 'max' && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {[1080, 2048, 4096].map((px) => (
                    <button
                      key={px}
                      type="button"
                      disabled={isConverting}
                      onClick={() => onChangeMaxDim(px)}
                      className={cn(
                        'h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors',
                        maxDim === px
                          ? 'bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416]'
                          : 'bg-[#f6f8fb] dark:bg-[#1c1c20] text-slate-600 dark:text-slate-300 hover:text-on-surface'
                      )}
                    >
                      {px}px
                    </button>
                  ))}
                  <input
                    type="number"
                    min={128}
                    max={16384}
                    disabled={isConverting}
                    value={maxDim}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n)) onChangeMaxDim(n);
                    }}
                    className="w-24 h-8 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-on-surface tabular-nums outline-none"
                  />
                  <span className="text-[11px] text-slate-400">px max</span>
                </div>
              )}
            </div>
          </>
        )}

        {activeKind === 'video' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-on-surface">Convert Video To</label>
              <div className="grid grid-cols-4 gap-2">
                {VIDEO_FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    disabled={isConverting}
                    onClick={() => onSelectFormat(fmt.id)}
                    className={segBtn(targetFormat === fmt.id)}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Or Extract Audio Only
              </label>
              <div className="grid grid-cols-5 gap-2">
                {AUDIO_FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    disabled={isConverting}
                    onClick={() => onSelectFormat(fmt.id)}
                    className={segBtn(targetFormat === fmt.id)}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeKind === 'audio' && (
          <div className="space-y-2">
            <label className="text-xs font-medium text-on-surface">Convert Audio To</label>
            <div className="grid grid-cols-5 gap-2">
              {AUDIO_FORMATS.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  disabled={isConverting}
                  onClick={() => onSelectFormat(fmt.id)}
                  className={segBtn(targetFormat === fmt.id)}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Output Destination & Batch Folder */}
        <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06] space-y-3">
          {matchingCount > 1 && (
            <label className="flex items-center justify-between text-xs cursor-pointer">
              <span className="text-slate-600 dark:text-slate-300">
                Put converted batch in a clean subfolder
              </span>
              <input
                type="checkbox"
                disabled={isConverting}
                checked={createSubfolder}
                onChange={(e) => onToggleSubfolder(e.target.checked)}
                className="h-4 w-4 accent-[#141416] dark:accent-[#6dc4a6]"
              />
            </label>
          )}

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 truncate">
              <FolderOpen className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{outputDir || 'Downloads/Solstice'}</span>
            </span>
            <button
              type="button"
              disabled={isConverting}
              onClick={onPickOutputDir}
              className="text-on-surface font-medium hover:underline cursor-pointer shrink-0 ml-3"
            >
              Change
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">
            {errorMsg}
          </div>
        )}

        {isConverting ? (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface font-medium truncate">
                {progress?.detail || 'Converting...'}
              </span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400 ml-3">
                {progress?.percent ?? 5}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#f6f8fb] dark:bg-[#1c1c20] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#141416] dark:bg-[#6dc4a6] transition-[width] duration-200"
                style={{ width: `${Math.max(4, progress?.percent ?? 4)}%` }}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onCancelConvert}
                className="h-8 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-xs font-medium text-on-surface cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={matchingCount === 0}
            onClick={onStartConvert}
            className="w-full h-11 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white disabled:opacity-40 text-white dark:text-[#141416] text-xs font-medium inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(15,23,42,0.12)] cursor-pointer transition-colors"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            <span>
              Convert {matchingCount} {matchingCount === 1 ? 'File' : 'Files'} to{' '}
              {targetFormat.toUpperCase()}
            </span>
          </button>
        )}
      </section>
    </div>
  );
};
