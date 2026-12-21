import React, { useEffect, useState } from 'react';
import { Aperture, BookOpen, PenTool } from 'lucide-react';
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
  docs: 'bg-[#f4f7fc] dark:bg-[#1e2128]',
  pdf: 'bg-[#fcf7f9] dark:bg-[#251f22]',
  whiteboard: 'bg-[#fdfaf5] dark:bg-[#24211b]',
  photo: 'bg-[#f6f3fc] dark:bg-[#211e28]',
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

  const bgCls = STAGE_BG[file.tool] || 'bg-slate-100/70 dark:bg-[#1e1e22]';

  // PDF real Page 1 sheet preview
  if (file.tool === 'pdf') {
    return (
      <div className={cn('relative w-full h-full overflow-hidden flex items-center justify-center p-3.5', bgCls)}>
        {preview?.imageDataUrl ? (
          <div className="h-full max-w-full aspect-[3/4] rounded-lg overflow-hidden bg-white dark:bg-[#e5e7ec] shadow-[0_6px_18px_-6px_rgba(15,23,42,0.18)] dark:shadow-[0_10px_24px_-6px_rgba(0,0,0,0.65)] border border-slate-900/[0.06] dark:border-transparent transition-transform duration-500 group-hover:scale-[1.03]">
            <img
              src={preview.imageDataUrl}
              alt={file.fileName}
              className="w-full h-full object-cover object-top dark:brightness-[0.91] dark:contrast-[0.98]"
              draggable={false}
            />
          </div>
        ) : (
          <div className="h-full aspect-[3/4] rounded-lg bg-white dark:bg-[#e5e7ec] shadow-[0_4px_14px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_12px_28px_-6px_rgba(0,0,0,0.72)] border border-slate-900/[0.05] p-3 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="h-2 w-10 rounded-full bg-rose-200/80 dark:bg-rose-400/45" />
              <div className="h-1.5 w-full rounded-full bg-slate-200/85 dark:bg-slate-400/35" />
              <div className="h-1.5 w-4/5 rounded-full bg-slate-200/65 dark:bg-slate-400/25" />
              <div className="h-1.5 w-3/5 rounded-full bg-slate-200/65 dark:bg-slate-400/25" />
            </div>
            <BookOpen className="h-4 w-4 text-rose-300 dark:text-rose-500/70 self-end" />
          </div>
        )}
      </div>
    );
  }

  // Whiteboard SVG miniature drawing preview on softly dimmed physical sketch paper
  if (file.tool === 'whiteboard') {
    return (
      <div className={cn('relative w-full h-full overflow-hidden flex items-center justify-center p-3', bgCls)}>
        <div className="w-full h-full rounded-xl bg-white dark:bg-[#ebeae5] border border-slate-900/[0.06] dark:border-transparent shadow-[0_6px_18px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_10px_24px_-6px_rgba(0,0,0,0.65)] flex items-center justify-center overflow-hidden p-2.5 transition-transform duration-500 group-hover:scale-[1.02]">
          {preview?.imageDataUrl ? (
            <img
              src={preview.imageDataUrl}
              alt={file.fileName}
              className="w-full h-full object-contain dark:brightness-[0.94] dark:contrast-[1.04]"
              draggable={false}
            />
          ) : (
            <PenTool className="h-5 w-5 text-slate-300 dark:text-slate-500" />
          )}
        </div>
      </div>
    );
  }

  // Photo project thumbnail preview
  if (file.tool === 'photo') {
    return (
      <div className={cn('relative w-full h-full overflow-hidden flex items-center justify-center p-3', bgCls)}>
        <div className="w-full h-full rounded-xl bg-[#1b1b1e] border border-slate-900/[0.08] dark:border-transparent shadow-[0_6px_18px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_10px_24px_-6px_rgba(0,0,0,0.65)] flex items-center justify-center overflow-hidden transition-transform duration-500 group-hover:scale-[1.02]">
          {preview?.imageDataUrl ? (
            <img
              src={preview.imageDataUrl}
              alt={file.fileName}
              className="w-full h-full object-cover"
              draggable={false}
            />
          ) : (
            <Aperture className="h-5 w-5 text-slate-400" />
          )}
        </div>
      </div>
    );
  }

  // Docs mini live document sheet on softly dimmed physical ivory paper
  const hasRealLines = Boolean(preview?.textTitle || (preview?.textLines && preview.textLines.length > 0));
  return (
    <div className={cn('relative w-full h-full overflow-hidden px-4 pt-3.5 pb-0 flex justify-center', bgCls)}>
      <div
        className={cn(
          'w-full h-full rounded-t-xl bg-white dark:bg-[#e5e7ec] border border-b-0 border-slate-900/[0.06] dark:border-transparent',
          'shadow-[0_6px_20px_-8px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_24px_-6px_rgba(0,0,0,0.65)] transition-transform duration-500 group-hover:-translate-y-0.5',
          isHero ? 'p-5' : 'p-3.5'
        )}
      >
        {hasRealLines ? (
          <div className="space-y-1.5 overflow-hidden">
            {preview?.textTitle && (
              <p
                className={cn(
                  'font-semibold text-slate-800 dark:text-[#141416] leading-snug line-clamp-2',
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
                  'text-slate-500 dark:text-slate-600 leading-relaxed line-clamp-1',
                  isHero ? 'text-[11.5px]' : 'text-[10px]'
                )}
              >
                {line}
              </p>
            ))}
          </div>
        ) : (
          <div className="space-y-2 pt-0.5">
            <div className="h-2 w-1/2 rounded-full bg-slate-200/85 dark:bg-slate-400/40" />
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-400/25" />
            <div className="h-1.5 w-5/6 rounded-full bg-slate-100 dark:bg-slate-400/25" />
            <div className="h-1.5 w-2/3 rounded-full bg-slate-100 dark:bg-slate-400/25" />
          </div>
        )}
      </div>
    </div>
  );
};
