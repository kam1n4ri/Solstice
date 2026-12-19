import React, { useEffect, useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import {
  FilePreviewData,
  getCachedFilePreview,
  loadFilePreview,
} from '@/lib/hub/filePreviewService';
import { cn } from '@/lib/utils';

interface DocsThumbnailPreviewProps {
  title: string;
  filePath?: string;
  format?: string;
  lastModified?: number;
  snippet?: string;
  previewHtml?: string;
  variant?: 'card' | 'hero' | 'mini';
  className?: string;
}

function extractLines(previewHtml?: string, snippet?: string): string[] {
  const raw = previewHtml
    ? previewHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : (snippet || '').trim();
  if (!raw) return [];
  const words = raw.split(' ');
  const chunks: string[] = [];
  for (let i = 0; i < words.length && chunks.length < 5; i += 7) {
    chunks.push(words.slice(i, i + 7).join(' '));
  }
  return chunks;
}

/** Crisp white paper-sheet preview on Docs' soft-blue matte stage with live disk fallback. */
export const DocsThumbnailPreview: React.FC<DocsThumbnailPreviewProps> = ({
  title,
  filePath,
  format = 'html',
  lastModified = 0,
  snippet,
  previewHtml,
  variant = 'card',
  className,
}) => {
  const localLines = useMemo(
    () => extractLines(previewHtml, snippet),
    [previewHtml, snippet]
  );

  const fileRecord = useMemo(
    () =>
      filePath
        ? {
            filePath,
            fileName: `${title}.${format}`,
            tool: 'docs' as const,
            lastModified,
          }
        : null,
    [filePath, title, format, lastModified]
  );

  const [diskPreview, setDiskPreview] = useState<FilePreviewData | undefined>(() =>
    fileRecord ? getCachedFilePreview(fileRecord) : undefined
  );

  useEffect(() => {
    if (!fileRecord || localLines.length > 0) return;
    let active = true;
    const cached = getCachedFilePreview(fileRecord);
    if (cached) {
      setDiskPreview(cached);
      return;
    }
    loadFilePreview(fileRecord).then((res) => {
      if (active) setDiskPreview(res);
    });
    return () => {
      active = false;
    };
  }, [fileRecord, localLines.length]);

  const lines = localLines.length > 0 ? localLines : diskPreview?.textLines || [];
  const displayTitle = diskPreview?.textTitle || title;

  if (variant === 'mini') {
    return (
      <div
        className={cn(
          'w-9 h-10 rounded-lg bg-[#f4f7fc] dark:bg-[#121319] border border-slate-900/[0.06] dark:border-white/[0.08] p-1 flex items-center justify-center shrink-0 overflow-hidden',
          className
        )}
      >
        <div className="w-full h-full rounded-[4px] bg-white dark:bg-[#e5e7ec] shadow-[0_1px_3px_rgba(15,23,42,0.08)] p-1 flex flex-col justify-between">
          <div className="space-y-0.5">
            <div className="h-[2px] w-3.5 rounded-full bg-[#9bbef0] dark:bg-[#5c8bd6]" />
            <div className="h-[1.5px] w-full rounded-full bg-slate-200 dark:bg-slate-400/40" />
            <div className="h-[1.5px] w-4/5 rounded-full bg-slate-200/80 dark:bg-slate-400/30" />
          </div>
          <span className="text-[5px] font-mono uppercase text-slate-400 dark:text-slate-600 leading-none">
            {format}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'w-full h-full bg-[#f4f7fc] dark:bg-[radial-gradient(ellipse_90%_65%_at_50%_0%,rgba(96,165,250,0.12),transparent_72%),linear-gradient(180deg,#121319_0%,#0e0f14_100%)] flex items-center justify-center select-none overflow-hidden',
        variant === 'hero' ? 'p-3.5' : 'p-3',
        className
      )}
    >
      <div
        className={cn(
          'h-full rounded-lg bg-white dark:bg-[#e5e7ec] border border-slate-900/[0.06] dark:border-white/15 shadow-[0_6px_18px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_12px_28px_-6px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col text-left transition-transform duration-300 group-hover:scale-[1.02]',
          variant === 'hero' ? 'w-[104px] p-3' : 'w-[106px] p-2.5'
        )}
      >
        <div className="h-1 w-7 rounded-full bg-[#9bbef0] dark:bg-[#5c8bd6] mb-1.5 shrink-0" />
        <p className="text-[8px] font-semibold text-[#141416] dark:text-[#141416] leading-tight line-clamp-2 mb-1.5 pb-1 border-b border-slate-900/[0.06] dark:border-slate-900/[0.10]">
          {displayTitle || 'Untitled document'}
        </p>

        {lines.length > 0 ? (
          <div className="space-y-1 flex-1 overflow-hidden">
            {lines.slice(0, 4).map((line, idx) => (
              <p
                key={idx}
                className="text-[6.5px] text-slate-500 dark:text-slate-600 leading-snug line-clamp-2"
              >
                {line}
              </p>
            ))}
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-center gap-1.5 opacity-65">
            <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-400/40" />
            <div className="h-1 w-5/6 rounded-full bg-slate-200 dark:bg-slate-400/30" />
            <div className="h-1 w-2/3 rounded-full bg-slate-200 dark:bg-slate-400/25" />
            <div className="pt-1 flex justify-end text-slate-300 dark:text-slate-500">
              <FileText className="w-3 h-3" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
