import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { RecentFileRecord } from '@shared/types';
import {
  FilePreviewData,
  getCachedFilePreview,
  loadFilePreview,
} from '@/lib/hub/filePreviewService';
import { cn } from '@/lib/utils';

interface PdfPageThumbProps {
  filePath: string;
  fileName: string;
  lastModified: number;
  variant?: 'hero' | 'card' | 'mini';
}

/** Renders a live Page 1 sheet thumbnail for a PDF using the shared Hub preview service. */
export const PdfPageThumb: React.FC<PdfPageThumbProps> = ({
  filePath,
  fileName,
  lastModified,
  variant = 'card',
}) => {
  const [preview, setPreview] = useState<FilePreviewData | undefined>(() => {
    if (!filePath) return undefined;
    return getCachedFilePreview({ tool: 'pdf', filePath, fileName, lastModified });
  });

  useEffect(() => {
    if (!filePath) {
      setPreview(undefined);
      return;
    }
    const record: RecentFileRecord = { tool: 'pdf', filePath, fileName, lastModified };
    const cached = getCachedFilePreview(record);
    if (cached) {
      setPreview(cached);
      return;
    }
    let alive = true;
    loadFilePreview(record).then((data) => {
      if (alive) setPreview(data);
    });
    return () => {
      alive = false;
    };
  }, [filePath, fileName, lastModified]);

  if (variant === 'mini') {
    return (
      <div className="w-9 h-11 shrink-0 rounded-lg overflow-hidden bg-[#fcf7f9] dark:bg-[#121319] border border-slate-900/[0.06] dark:border-white/[0.08] flex items-center justify-center p-1">
        {preview?.imageDataUrl ? (
          <img
            src={preview.imageDataUrl}
            alt={fileName}
            className="w-full h-full object-cover object-top rounded-[4px] bg-white dark:brightness-[0.91]"
            draggable={false}
          />
        ) : (
          <BookOpen className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative w-full h-full overflow-hidden flex items-center justify-center bg-[#fcf7f9] dark:bg-[radial-gradient(ellipse_90%_65%_at_50%_0%,rgba(251,113,133,0.12),transparent_72%),linear-gradient(180deg,#121319_0%,#0e0f14_100%)]',
        variant === 'hero' ? 'p-3.5' : 'p-3'
      )}
    >
      {preview?.imageDataUrl ? (
        <div className="h-full max-w-full aspect-[3/4] rounded-lg overflow-hidden bg-white dark:bg-[#e5e7ec] shadow-[0_6px_18px_-6px_rgba(15,23,42,0.18)] dark:shadow-[0_12px_28px_-6px_rgba(0,0,0,0.75)] border border-slate-900/[0.06] dark:border-white/15 transition-transform duration-500 group-hover:scale-[1.03]">
          <img
            src={preview.imageDataUrl}
            alt={fileName}
            className="w-full h-full object-cover object-top dark:brightness-[0.91] dark:contrast-[0.98]"
            draggable={false}
          />
        </div>
      ) : (
        <div className="h-full aspect-[3/4] rounded-lg bg-white dark:bg-[#e5e7ec] shadow-[0_4px_14px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_28px_-6px_rgba(0,0,0,0.72)] border border-slate-900/[0.05] p-3 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="h-2 w-10 rounded-full bg-slate-200/90 dark:bg-white/[0.14]" />
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08]" />
            <div className="h-1.5 w-4/5 rounded-full bg-slate-200/60 dark:bg-white/[0.06]" />
            <div className="h-1.5 w-3/5 rounded-full bg-slate-200/60 dark:bg-white/[0.06]" />
          </div>
          <BookOpen className="h-4 w-4 text-slate-300 dark:text-slate-500 self-end" />
        </div>
      )}
    </div>
  );
};
