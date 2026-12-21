import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowUpRight, FolderOpen, Loader2, UploadCloud } from 'lucide-react';
import { fetchMergedRecentPdfs, formatPdfDate, RecentPdfItem } from '../../home/PdfRecentStorage';
import { PdfPageThumb } from '../../home/PdfPageThumb';
import { cn } from '@/lib/utils';

interface PdfToolDropzoneProps {
  title: string;
  description: string;
  buttonLabel?: string;
  multiple?: boolean;
  isDragOver?: boolean;
  compactTop?: boolean;
  error?: string | null;
  onSelectFile: () => void;
  onDropFiles: (files: FileList) => void;
  onDragChange?: (dragging: boolean) => void;
  onPickRecent?: (item: RecentPdfItem) => Promise<void> | void;
}

/**
 * Shared matte dusty-blush empty-state dropzone + Recent PDFs quick-picker
 * for standalone PDF tools, matching PDF Home & DESIGN_SYSTEM.md.
 */
export const PdfToolDropzone: React.FC<PdfToolDropzoneProps> = ({
  title,
  description,
  buttonLabel = 'Select PDF',
  isDragOver: externalDragOver = false,
  compactTop = false,
  error,
  onSelectFile,
  onDropFiles,
  onDragChange,
  onPickRecent,
}) => {
  const [localDragOver, setLocalDragOver] = useState(false);
  const [recentItems, setRecentItems] = useState<RecentPdfItem[]>([]);
  const [loadingRecentId, setLoadingRecentId] = useState<string | null>(null);

  useEffect(() => {
    fetchMergedRecentPdfs()
      .then((list) => setRecentItems(list.slice(0, 4)))
      .catch(() => setRecentItems([]));
  }, []);

  const isDragOver = externalDragOver || localDragOver;

  const setDragging = (next: boolean) => {
    setLocalDragOver(next);
    onDragChange?.(next);
  };

  const handlePickRecent = async (item: RecentPdfItem) => {
    if (!onPickRecent || loadingRecentId) return;
    try {
      setLoadingRecentId(item.id);
      await onPickRecent(item);
    } finally {
      setLoadingRecentId(null);
    }
  };

  return (
    <div
      className={cn(
        'flex-1 overflow-y-auto bg-[#f6f8fb] dark:bg-[#1b1b1e]',
        compactTop ? 'px-6 sm:px-10 pt-2 pb-10' : 'p-6 sm:p-10'
      )}
    >
      <div
        className={cn(
          'max-w-3xl w-full mx-auto space-y-8 my-auto',
          !compactTop && 'pt-4 sm:pt-8'
        )}
      >
        {/* Matte Dusty-Blush Studio Card */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files?.length) onDropFiles(e.dataTransfer.files);
          }}
          className={cn(
            'group relative w-full rounded-2xl overflow-hidden transition-all duration-200',
            'shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_30px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_14px_36px_-12px_rgba(0,0,0,0.52)]',
            isDragOver
              ? 'scale-[0.996] bg-[linear-gradient(155deg,#fae8ee_0%,#f7d6e0_55%,#f0c2d0_100%)] dark:bg-[linear-gradient(155deg,#3d2a33_0%,#33232b_55%,#291c22_100%)]'
              : 'bg-[linear-gradient(155deg,#fdf0f3_0%,#fae0e7_48%,#f5ced9_82%,#eebcc9_100%)] dark:bg-[linear-gradient(155deg,#33242b_0%,#2b1f25_52%,#23191e_100%)]'
          )}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 dark:opacity-10"
            style={{
              background: 'linear-gradient(20deg, rgba(255,255,255,0.42) 0%, transparent 48%)',
            }}
          />

          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 px-7 py-7 sm:px-9 sm:py-8">
            <div className="flex-1 flex flex-col items-start text-left max-w-md">
              <h2 className="text-[20px] sm:text-[22px] font-semibold text-[#141416] dark:text-[#f5f5f7] tracking-[-0.02em] leading-snug">
                {isDragOver ? 'Release to load PDF' : title}
              </h2>
              <p className="text-xs text-[#141416]/65 dark:text-[#f5f5f7]/75 mt-1.5 leading-relaxed">
                {description}
              </p>

              {error && (
                <div className="mt-3.5 px-3 py-2 rounded-xl bg-white/75 dark:bg-rose-950/60 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center gap-3 mt-5">
                <button
                  type="button"
                  onClick={onSelectFile}
                  className="h-9 px-4 rounded-xl bg-white/90 hover:bg-white dark:bg-[#f5f5f7] dark:hover:bg-white text-[#141416] shadow-[0_2px_8px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.4)] active:scale-[0.98] text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-slate-700" />
                  <span>{buttonLabel}</span>
                </button>
                <span className="text-[11px] text-[#141416]/50 dark:text-[#f5f5f7]/65">
                  or drop file here
                </span>
              </div>
            </div>

            <div className="hidden md:flex items-center justify-center shrink-0 w-44 h-32">
              {isDragOver ? (
                <div className="w-full h-full rounded-2xl bg-white/45 dark:bg-white/[0.08] flex flex-col items-center justify-center gap-1.5 text-[#141416]/75 dark:text-[#f5f5f7]/85">
                  <UploadCloud className="w-5 h-5" />
                  <span className="text-[11px] font-medium">Drop PDF</span>
                </div>
              ) : (
                <div className="relative w-36 h-28 flex items-center justify-center">
                  <div className="absolute -rotate-6 -translate-x-3 h-24 w-[72px] rounded-xl bg-white/75 dark:bg-[#d5d8e0]/80 shadow-xs dark:shadow-[0_10px_24px_rgba(0,0,0,0.6)] transition-transform duration-300 group-hover:-rotate-10" />
                  <div className="relative z-10 h-28 w-[80px] rounded-xl bg-white dark:bg-[#e8eaef] shadow-[0_12px_26px_-10px_rgba(15,23,42,0.16)] dark:shadow-[0_16px_32px_-8px_rgba(0,0,0,0.75)] p-2.5 flex flex-col justify-between transition-transform duration-300 group-hover:translate-x-1">
                    <div className="space-y-1.5">
                      <div className="h-1.5 w-7 rounded-full bg-[#e6a4b7] dark:bg-[#d87290]" />
                      <div className="h-1.5 w-full rounded-full bg-slate-200/85 dark:bg-slate-400/45" />
                      <div className="h-1.5 w-4/5 rounded-full bg-slate-200/65 dark:bg-slate-400/35" />
                      <div className="h-2.5 w-full rounded bg-[#fae6ec] dark:bg-[#f0c7d4]" />
                    </div>
                    <div className="h-1 w-5 rounded-full bg-slate-200/70 dark:bg-slate-400/35 self-end" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Optional Quick-Pick Recent PDFs */}
        {onPickRecent && recentItems.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-on-surface">
                Or pick a recent PDF
              </h3>
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                {recentItems.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recentItems.map((item) => {
                const displayName = `${item.title.replace(/\.pdf$/i, '')}.pdf`;
                const isBusy = loadingRecentId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={Boolean(loadingRecentId)}
                    onClick={() => handlePickRecent(item)}
                    className="group p-2.5 rounded-2xl text-left bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2b2b31] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-10px_rgba(15,23,42,0.10)] dark:hover:shadow-[0_10px_24px_rgba(0,0,0,0.42)] transition-all flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PdfPageThumb
                        filePath={item.filePath}
                        fileName={displayName}
                        lastModified={item.lastModified}
                        variant="mini"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-on-surface truncate">
                          {displayName}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          {formatPdfDate(item.lastModified)}
                        </p>
                      </div>
                    </div>

                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400 shrink-0 mr-1" />
                    ) : (
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-on-surface transition-colors shrink-0 mr-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
