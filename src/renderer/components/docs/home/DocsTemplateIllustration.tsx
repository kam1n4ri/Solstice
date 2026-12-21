import React from 'react';
import { cn } from '@/lib/utils';

interface DocsTemplateIllustrationProps {
  templateId: string;
  compact?: boolean;
  tall?: boolean;
  FallbackIcon: React.ComponentType<{ className?: string }>;
}

/** Minimal monochrome + whisper-blue miniature page marks for Docs templates. */
export const DocsTemplateIllustration: React.FC<DocsTemplateIllustrationProps> = ({
  templateId,
  compact = false,
  tall = false,
  FallbackIcon,
}) => {
  const heightClass = compact ? 'h-16' : tall ? 'h-32' : 'h-24';

  const sheetClass = cn(
    'rounded-xl bg-white dark:bg-[#1c1c20] border border-slate-900/[0.08] dark:border-transparent shadow-[0_6px_16px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_8px_18px_rgba(0,0,0,0.45)] p-2.5 flex flex-col justify-between transition-transform duration-300 group-hover:-translate-y-0.5',
    compact ? 'w-12 h-14' : tall ? 'w-20 h-26 p-3' : 'w-16 h-20'
  );

  const renderInner = () => {
    switch (templateId) {
      case 'blank':
        return (
          <div className={sheetClass}>
            <div className="h-1.5 w-5 rounded-full bg-slate-200 dark:bg-white/15" />
            <div className="flex items-center justify-end">
              <span className="text-[11px] font-medium text-slate-300 dark:text-slate-600 leading-none">
                +
              </span>
            </div>
          </div>
        );

      case 'meeting-notes':
        return (
          <div className={sheetClass}>
            <div className="space-y-1.5">
              <div className="h-1.5 w-7 rounded-full bg-[#9bbef0] dark:bg-[#6a93cf]" />
              <div className="space-y-1">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-[2px] border border-slate-300 dark:border-slate-600 shrink-0" />
                    <span className="h-1 flex-1 rounded-full bg-slate-200 dark:bg-white/15" />
                  </div>
                ))}
              </div>
            </div>
            <div className="h-1 w-5 rounded-full bg-slate-200/70 dark:bg-white/10" />
          </div>
        );

      case 'project-brief':
        return (
          <div className={sheetClass}>
            <div className="space-y-1.5">
              <div className="h-1.5 w-8 rounded-full bg-slate-800/75 dark:bg-white/65" />
              <div className="h-3.5 w-full rounded-md bg-[#edf4fd] dark:bg-[#2a364a]" />
              <div className="space-y-1">
                <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-white/15" />
                <div className="h-1 w-3/4 rounded-full bg-slate-200/80 dark:bg-white/10" />
              </div>
            </div>
          </div>
        );

      case 'weekly-plan':
        return (
          <div className={sheetClass}>
            <div className="space-y-1.5">
              <div className="h-1.5 w-6 rounded-full bg-[#9bbef0] dark:bg-[#6a93cf]" />
              <div className="grid grid-cols-2 gap-1">
                <div className="h-3 rounded bg-slate-100 dark:bg-white/[0.07]" />
                <div className="h-3 rounded bg-slate-100 dark:bg-white/[0.07]" />
                <div className="h-3 rounded bg-slate-100 dark:bg-white/[0.07]" />
                <div className="h-3 rounded bg-[#edf4fd] dark:bg-[#2a364a]" />
              </div>
            </div>
          </div>
        );

      case 'study-notes':
        return (
          <div className={sheetClass}>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold tracking-tight text-slate-700 dark:text-slate-200 leading-none">
                  Aa
                </span>
                <span className="h-1 w-4 rounded-full bg-[#9bbef0] dark:bg-[#6a93cf]" />
              </div>
              <div className="space-y-1 pt-0.5">
                <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-white/15" />
                <div className="h-1 w-5/6 rounded-full bg-slate-200/80 dark:bg-white/[0.12]" />
                <div className="h-1 w-2/3 rounded-full bg-slate-200/60 dark:bg-white/10" />
              </div>
            </div>
          </div>
        );

      case 'formal-letter':
        return (
          <div className={sheetClass}>
            <div className="space-y-1.5">
              <div className="flex justify-end">
                <div className="h-1 w-5 rounded-full bg-slate-300 dark:bg-white/25" />
              </div>
              <div className="h-1 w-6 rounded-full bg-slate-400/70 dark:bg-white/35" />
              <div className="space-y-1 pt-0.5">
                <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-white/15" />
                <div className="h-1 w-4/5 rounded-full bg-slate-200/75 dark:bg-white/10" />
              </div>
            </div>
            <div className="h-1 w-5 rounded-full bg-[#9bbef0] dark:bg-[#6a93cf]" />
          </div>
        );

      default:
        return (
          <div className="w-11 h-11 rounded-2xl bg-[#f6f8fb] dark:bg-white/[0.06] flex items-center justify-center text-slate-500 dark:text-slate-300">
            <FallbackIcon className="w-5 h-5 stroke-[1.6]" />
          </div>
        );
    }
  };

  return (
    <div className={cn('w-full flex items-center justify-center', heightClass)}>
      {renderInner()}
    </div>
  );
};
