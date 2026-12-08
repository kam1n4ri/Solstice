import React, { useEffect, useState } from 'react';
import { BookOpen, FileText, Image, Layers, PenTool } from 'lucide-react';
import { RecentFileRecord } from '@shared/types';
import {
  FilePreviewData,
  getCachedFilePreview,
  loadFilePreview,
} from '@/lib/hub/filePreviewService';
import { cn } from '@/lib/utils';

interface HubFilePreviewStageProps {
  file: RecentFileRecord;
  isHero?: boolean;
}

const STAGE_BG: Record<string, string> = {
  docs: 'bg-[#f4f7fc] dark:bg-[#212632]',
  pdf: 'bg-[#fcf7f9] dark:bg-[#2a2126]',
  whiteboard: 'bg-[#fdfaf5] dark:bg-[#28241d]',
  photo: 'bg-[#f6f3fc] dark:bg-[#262130]',
};

const FALLBACK_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  docs: FileText,
  pdf: BookOpen,
  whiteboard: PenTool,
  photo: Image,
};

export const HubFilePreviewStage: React.FC<HubFilePreviewStageProps> = ({
  file,
  isHero = false,
}) => {
  const [preview, setPreview] = useState<FilePreviewData | undefined>(() =>
    getCachedFilePreview(file)
  );

  useEffect(() => {
    const cached = getCachedFilePreview(file);
    if (cached) {
      setPreview(cached);
      return;
    }
    let alive = true;
    loadFilePreview(file).then((data) => {
      if (alive) setPreview(data);
    });
    return () => {
      alive = false;
    };
  }, [file]);

  const bgCls = STAGE_BG[file.tool] || 'bg-slate-100/70 dark:bg-white/[0.04]';
  const Icon = FALLBACK_ICON[file.tool] || Layers;

  // Photo full-bleed preview
  if (file.tool === 'photo') {
    return (
      <div className={cn('relative w-full h-full overflow-hidden flex items-center justify-center', bgCls)}>
        {preview?.imageDataUrl ? (
          <img
            src={preview.imageDataUrl}
            alt={file.fileName}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            draggable={false}
          />
        ) : (
          <Icon className="h-7 w-7 text-violet-300 dark:text-violet-400/50" />
        )}
      </div>
    );
  }

  // PDF real Page 1 sheet preview
  if (file.tool === 'pdf') {
    return (
      <div className={cn('relative w-full h-full overflow-hidden flex items-center justify-center p-3.5', bgCls)}>
        {preview?.imageDataUrl ? (
          <div className="h-full max-w-full aspect-[3/4] rounded-lg overflow-hidden bg-white shadow-[0_6px_18px_-6px_rgba(15,23,42,0.18)] border border-slate-900/[0.06] transition-transform duration-500 group-hover:scale-[1.03]">
            <img
              src={preview.imageDataUrl}
              alt={file.fileName}
              className="w-full h-full object-cover object-top dark:brightness-[0.92] dark:contrast-[0.97]"
              draggable={false}
            />
          </div>
        ) : (
          <div className="h-full aspect-[3/4] rounded-lg bg-white dark:bg-[#292d38] shadow-[0_4px_14px_-6px_rgba(15,23,42,0.12)] border border-slate-900/[0.05] p-3 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="h-2 w-10 rounded-full bg-rose-200/75 dark:bg-rose-400/25" />
              <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.08]" />
              <div className="h-1.5 w-4/5 rounded-full bg-slate-200/60 dark:bg-white/[0.06]" />
              <div className="h-1.5 w-3/5 rounded-full bg-slate-200/60 dark:bg-white/[0.06]" />
            </div>
            <BookOpen className="h-4 w-4 text-rose-300 dark:text-rose-400/50 self-end" />
          </div>
        )}
      </div>
    );
  }

  // Whiteboard SVG miniature drawing preview
  if (file.tool === 'whiteboard') {
    return (
      <div className={cn('relative w-full h-full overflow-hidden flex items-center justify-center p-4', bgCls)}>
        {preview?.imageDataUrl ? (
          <img
            src={preview.imageDataUrl}
            alt={file.fileName}
            className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full rounded-xl bg-white/70 dark:bg-white/[0.03] border border-amber-900/[0.06] dark:border-white/[0.06] flex items-center justify-center">
            <PenTool className="h-6 w-6 text-amber-400/60 dark:text-amber-300/40" />
          </div>
        )}
      </div>
    );
  }

  // Docs mini live document sheet
  const hasRealLines = Boolean(preview?.textTitle || (preview?.textLines && preview.textLines.length > 0));
  return (
    <div className={cn('relative w-full h-full overflow-hidden px-4 pt-4 pb-0 flex justify-center', bgCls)}>
      <div
        className={cn(
          'w-full h-full rounded-t-xl bg-white dark:bg-[#292d38] border border-b-0 border-slate-900/[0.06] dark:border-white/[0.07]',
          'shadow-[0_6px_20px_-8px_rgba(15,23,42,0.12)] transition-transform duration-500 group-hover:-translate-y-0.5',
          isHero ? 'p-5' : 'p-3.5'
        )}
      >
        {hasRealLines ? (
          <div className="space-y-1.5 overflow-hidden">
            {preview?.textTitle && (
              <p
                className={cn(
                  'font-semibold text-slate-800 dark:text-slate-100 leading-snug line-clamp-2',
                  isHero ? 'text-[14px] mb-2' : 'text-[11px] mb-1.5'
                )}
              >
                {preview.textTitle}
              </p>
            )}
            {(preview?.textLines || []).slice(0, isHero ? 6 : 3).map((line, i) => (
              <p
                key={i}
                className={cn(
                  'text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-1',
                  isHero ? 'text-[11.5px]' : 'text-[10px]'
                )}
              >
                {line}
              </p>
            ))}
          </div>
        ) : (
          <div className="space-y-2 pt-0.5">
            <div className="h-2 w-1/2 rounded-full bg-slate-200/80 dark:bg-white/[0.10]" />
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06]" />
            <div className="h-1.5 w-5/6 rounded-full bg-slate-100 dark:bg-white/[0.06]" />
            <div className="h-1.5 w-2/3 rounded-full bg-slate-100 dark:bg-white/[0.06]" />
          </div>
        )}
      </div>
    </div>
  );
};
