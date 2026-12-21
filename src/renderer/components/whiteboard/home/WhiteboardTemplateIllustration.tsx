import React from 'react';
import { cn } from '@/lib/utils';

interface WhiteboardTemplateIllustrationProps {
  templateId: string;
  compact?: boolean;
  FallbackIcon: React.ComponentType<{ className?: string }>;
}

/** Minimal monochrome + warm-amber miniature board marks for Whiteboard templates. */
export const WhiteboardTemplateIllustration: React.FC<WhiteboardTemplateIllustrationProps> = ({
  templateId,
  compact = false,
  FallbackIcon,
}) => {
  const heightClass = compact ? 'h-16' : 'h-24';

  const boardClass = cn(
    'rounded-xl bg-white dark:bg-[#1c1c20] border border-slate-900/[0.08] dark:border-transparent shadow-[0_6px_16px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_8px_18px_rgba(0,0,0,0.45)] p-2 flex items-center justify-center transition-transform duration-300 group-hover:-translate-y-0.5',
    compact ? 'w-[76px] h-[52px]' : 'w-[116px] h-[74px] p-2.5'
  );

  const renderInner = () => {
    switch (templateId) {
      case 'blank':
        return (
          <div className={cn(boardClass, 'justify-between items-end')}>
            <div className="h-1.5 w-6 rounded-full bg-slate-200 dark:bg-white/15 self-start" />
            <span className="text-xs font-medium text-slate-300 dark:text-slate-600 leading-none">
              +
            </span>
          </div>
        );

      case 'flowchart':
        return (
          <div className={boardClass}>
            <div className="flex items-center gap-1 w-full justify-center">
              <div className="h-3.5 w-4 rounded-md bg-slate-100 dark:bg-white/10 border border-slate-300/80 dark:border-white/20" />
              <div className="h-[1.5px] w-2 bg-slate-300 dark:bg-white/25" />
              <div className="h-3.5 w-3.5 rotate-45 rounded-[2px] bg-[#f8ebd0] dark:bg-[#493b25] border border-[#d6ab61]/80 dark:border-[#b88940]/70" />
              <div className="h-[1.5px] w-2 bg-slate-300 dark:bg-white/25" />
              <div className="h-3.5 w-4 rounded-md bg-slate-800/75 dark:bg-white/70" />
            </div>
          </div>
        );

      case 'mindmap':
        return (
          <div className={boardClass}>
            <svg viewBox="0 0 80 48" className="w-full h-full" fill="none">
              <path
                d="M40 24 L18 12 M40 24 L18 36 M40 24 L62 12 M40 24 L62 36"
                className="stroke-slate-300 dark:stroke-white/20"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <rect x="6" y="7" width="16" height="9" rx="4.5" className="fill-slate-100 dark:fill-white/10" />
              <rect x="6" y="32" width="16" height="9" rx="4.5" className="fill-slate-100 dark:fill-white/10" />
              <rect x="58" y="7" width="16" height="9" rx="4.5" className="fill-slate-100 dark:fill-white/10" />
              <rect x="58" y="32" width="16" height="9" rx="4.5" className="fill-slate-100 dark:fill-white/10" />
              <rect
                x="28"
                y="17"
                width="24"
                height="14"
                rx="7"
                className="fill-[#f3deb7] dark:fill-[#4d3d24] stroke-[#c79546] dark:stroke-[#c79546]/80"
                strokeWidth="1.2"
              />
            </svg>
          </div>
        );

      case 'kanban':
        return (
          <div className={boardClass}>
            <div className="grid grid-cols-3 gap-1 w-full h-full">
              <div className="rounded bg-slate-100/90 dark:bg-white/[0.06] p-0.5 flex flex-col gap-0.5">
                <div className="h-2 rounded-[2px] bg-[#f3deb7] dark:bg-[#4d3d24]" />
                <div className="h-2 rounded-[2px] bg-white dark:bg-white/15" />
              </div>
              <div className="rounded bg-slate-100/90 dark:bg-white/[0.06] p-0.5 flex flex-col gap-0.5">
                <div className="h-2.5 rounded-[2px] bg-white dark:bg-white/15" />
              </div>
              <div className="rounded bg-slate-100/90 dark:bg-white/[0.06] p-0.5 flex flex-col gap-0.5">
                <div className="h-2 rounded-[2px] bg-slate-300/70 dark:bg-white/25" />
              </div>
            </div>
          </div>
        );

      case 'wireframe':
        return (
          <div className={boardClass}>
            <div className="w-full h-full flex flex-col gap-1">
              <div className="h-2 w-full rounded-[3px] bg-slate-100 dark:bg-white/10 flex items-center px-1 gap-0.5">
                <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-white/30" />
                <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-white/30" />
              </div>
              <div className="flex-1 grid grid-cols-3 gap-1">
                <div className="col-span-2 rounded-[3px] bg-[#fdf6e8] dark:bg-[#3a3122] border border-[#ecd09e]/70 dark:border-[#6a5534]" />
                <div className="rounded-[3px] bg-slate-100 dark:bg-white/[0.08]" />
              </div>
            </div>
          </div>
        );

      case 'retro':
        return (
          <div className={boardClass}>
            <div className="flex items-center justify-center gap-1.5 w-full">
              <div className="w-4 h-4 rounded-[3px] bg-[#f8ebd0] dark:bg-[#4d3d24] -rotate-3 shadow-sm" />
              <div className="w-4 h-4 rounded-[3px] bg-slate-100 dark:bg-white/[0.12] rotate-2 shadow-sm" />
              <div className="w-4 h-4 rounded-[3px] bg-[#f3deb7] dark:bg-[#3f3320] -rotate-2 shadow-sm" />
            </div>
          </div>
        );

      case 'timeline':
        return (
          <div className={boardClass}>
            <div className="w-full flex flex-col items-center justify-center gap-1.5">
              <div className="w-full flex items-center justify-between px-1">
                <div className="h-2 w-4 rounded-[2px] bg-[#f3deb7] dark:bg-[#4d3d24]" />
                <div className="h-2 w-4 rounded-[2px] bg-slate-200 dark:bg-white/15" />
                <div className="h-2 w-4 rounded-[2px] bg-slate-200 dark:bg-white/15" />
              </div>
              <div className="relative w-full h-[1.5px] bg-slate-300 dark:bg-white/25 flex items-center justify-between px-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#c79546]" />
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
              </div>
            </div>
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
