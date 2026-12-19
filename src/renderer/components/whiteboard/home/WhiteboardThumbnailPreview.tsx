import React, { useEffect, useMemo, useState } from 'react';
import { PenTool } from 'lucide-react';
import {
  FilePreviewData,
  getCachedFilePreview,
  loadFilePreview,
} from '@/lib/hub/filePreviewService';
import { cn } from '@/lib/utils';

interface WhiteboardThumbnailPreviewProps {
  title: string;
  filePath?: string | null;
  format?: string;
  lastModified?: number;
  variant?: 'card' | 'hero' | 'mini';
  className?: string;
}

/** Live vector sketch thumbnail on Whiteboard's soft warm stage (#fdfaf5 / #23201b). */
export const WhiteboardThumbnailPreview: React.FC<WhiteboardThumbnailPreviewProps> = ({
  title,
  filePath,
  format = 'excalidraw',
  lastModified = 0,
  variant = 'card',
  className,
}) => {
  const fileRecord = useMemo(
    () =>
      filePath
        ? {
            filePath,
            fileName: `${title}.${format}`,
            tool: 'whiteboard' as const,
            lastModified,
          }
        : null,
    [filePath, title, format, lastModified]
  );

  const [preview, setPreview] = useState<FilePreviewData | undefined>(() =>
    fileRecord ? getCachedFilePreview(fileRecord) : undefined
  );

  useEffect(() => {
    if (!fileRecord) {
      setPreview(undefined);
      return;
    }
    let active = true;
    const cached = getCachedFilePreview(fileRecord);
    if (cached) {
      setPreview(cached);
      return;
    }
    loadFilePreview(fileRecord).then((res) => {
      if (active) setPreview(res);
    });
    return () => {
      active = false;
    };
  }, [fileRecord]);

  const imageUrl = preview?.imageDataUrl;

  if (variant === 'mini') {
    return (
      <div
        className={cn(
          'w-11 h-9 rounded-lg bg-[#fdfaf5] dark:bg-[#121319] border border-slate-900/[0.06] dark:border-white/[0.08] p-1 flex items-center justify-center shrink-0 overflow-hidden',
          className
        )}
      >
        <div className="w-full h-full rounded-[4px] bg-white dark:bg-[#ebeae5] shadow-[0_1px_3px_rgba(15,23,42,0.08)] flex items-center justify-center overflow-hidden p-0.5">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              className="w-full h-full object-contain dark:brightness-[0.94] dark:contrast-[1.04]"
              draggable={false}
            />
          ) : (
            <PenTool className="w-3 h-3 text-slate-300 dark:text-slate-500" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'w-full h-full bg-[#fdfaf5] dark:bg-[radial-gradient(ellipse_90%_65%_at_50%_0%,rgba(251,191,36,0.11),transparent_72%),linear-gradient(180deg,#121319_0%,#0e0f14_100%)] flex items-center justify-center select-none overflow-hidden',
        variant === 'hero' ? 'p-3.5' : 'p-3',
        className
      )}
    >
      <div
        className={cn(
          'w-full h-full rounded-xl bg-white dark:bg-[#ebeae5] border border-slate-900/[0.06] dark:border-white/15 shadow-[0_6px_18px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_12px_28px_-6px_rgba(0,0,0,0.75)] overflow-hidden flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.02]',
          variant === 'hero' ? 'p-3' : 'p-2.5'
        )}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={title}
            className="w-full h-full object-contain dark:brightness-[0.94] dark:contrast-[1.04] transition-opacity duration-200"
            draggable={false}
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 text-slate-300 dark:text-slate-600">
            <PenTool className="w-4 h-4 stroke-[1.6]" />
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
              Blank canvas
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
