import React from 'react';
import { ToolId } from '@shared/types';
import { cn } from '@/lib/utils';

const STAGE_SURFACE: Partial<Record<ToolId, string>> = {
  docs: 'bg-[#f4f7fc] dark:bg-[#212632]',
  pdf: 'bg-[#fcf7f9] dark:bg-[#2a2126]',
  whiteboard: 'bg-[#fdfaf5] dark:bg-[#28241d]',
  photo: 'bg-[#f6f3fc] dark:bg-[#262130]',
};

/** Subtle, pale studio-specific miniature artwork for each active Solstice studio card. */
export const StudioPreviewArt: React.FC<{ toolId: ToolId }> = ({ toolId }) => {
  const bg = STAGE_SURFACE[toolId] || 'bg-slate-100/70 dark:bg-white/[0.04]';

  if (toolId === 'docs') {
    return (
      <div className={cn('relative h-28 w-full overflow-hidden flex items-end justify-center px-5 pt-4', bg)}>
        <div className="w-full max-w-[168px] h-full rounded-t-xl bg-white dark:bg-[#292d38] shadow-[0_6px_18px_-6px_rgba(15,23,42,0.12)] border border-b-0 border-slate-900/[0.05] dark:border-white/[0.07] p-3.5 space-y-2 transition-transform duration-300 group-hover:-translate-y-1">
          <div className="h-2 w-14 rounded-full bg-blue-300/70 dark:bg-blue-400/40" />
          <div className="space-y-1.5 pt-0.5">
            <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.1]" />
            <div className="h-1.5 w-5/6 rounded-full bg-slate-200/65 dark:bg-white/[0.08]" />
            <div className="h-1.5 w-2/3 rounded-full bg-slate-200/55 dark:bg-white/[0.06]" />
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'pdf') {
    return (
      <div className={cn('relative h-28 w-full overflow-hidden flex items-center justify-center p-4', bg)}>
        <div className="relative h-20 w-[132px] flex items-center justify-center">
          <div className="absolute -rotate-6 -translate-x-3 h-[74px] w-[58px] rounded-lg bg-white/80 dark:bg-[#261b21] border border-slate-900/[0.05] dark:border-white/[0.07] shadow-sm transition-transform duration-300 group-hover:-rotate-12 group-hover:-translate-x-4" />
          <div className="relative z-10 h-[78px] w-[62px] rounded-lg bg-white dark:bg-[#2a1f26] border border-slate-900/[0.06] dark:border-white/[0.09] shadow-[0_6px_16px_-6px_rgba(15,23,42,0.14)] p-2.5 flex flex-col justify-between transition-transform duration-300 group-hover:translate-x-1">
            <div className="space-y-1.5">
              <div className="h-1.5 w-7 rounded-full bg-rose-300/80 dark:bg-rose-400/45" />
              <div className="h-1 w-full rounded-full bg-slate-200/85 dark:bg-white/[0.1]" />
              <div className="h-1 w-4/5 rounded-full bg-slate-200/70 dark:bg-white/[0.08]" />
              <div className="h-2.5 w-full rounded bg-rose-100/80 dark:bg-rose-400/15" />
            </div>
            <div className="h-1 w-4 rounded-full bg-slate-200/70 dark:bg-white/[0.08] self-end" />
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'whiteboard') {
    return (
      <div className={cn('relative h-28 w-full overflow-hidden flex items-center justify-center p-4', bg)}>
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-65 dark:opacity-30"
          style={{
            backgroundImage: 'radial-gradient(rgba(180, 145, 90, 0.25) 1px, transparent 1px)',
            backgroundSize: '12px 12px',
          }}
        />
        <svg
          viewBox="0 0 140 72"
          className="relative z-10 w-36 h-16 transition-transform duration-300 group-hover:scale-[1.04]"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="10"
            y="14"
            width="40"
            height="24"
            rx="6"
            className="fill-white dark:fill-[#262118] stroke-amber-400/65 dark:stroke-amber-300/45"
            strokeWidth="1.5"
          />
          <circle
            cx="106"
            cy="42"
            r="16"
            className="fill-amber-100/70 dark:fill-amber-400/15 stroke-amber-500/55 dark:stroke-amber-300/45"
            strokeWidth="1.5"
          />
          <path
            d="M52 26 C74 26, 70 42, 88 42"
            className="stroke-slate-400/75 dark:stroke-slate-400/60"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="3 3"
          />
        </svg>
      </div>
    );
  }

  // Photo studio preview
  return (
    <div className={cn('relative h-28 w-full overflow-hidden flex items-center justify-center p-4', bg)}>
      <div className="relative w-36 h-[74px] rounded-xl bg-white dark:bg-[#231d32] border border-slate-900/[0.06] dark:border-white/[0.09] shadow-[0_6px_16px_-6px_rgba(15,23,42,0.12)] p-2 flex flex-col justify-between transition-transform duration-300 group-hover:scale-[1.03]">
        <div className="flex-1 rounded-lg bg-gradient-to-br from-violet-100/80 via-fuchsia-50/70 to-slate-100/80 dark:from-violet-400/20 dark:via-fuchsia-400/10 dark:to-white/[0.04] overflow-hidden relative flex items-end">
          <svg viewBox="0 0 120 42" className="w-full h-9" preserveAspectRatio="none" aria-hidden="true">
            <path
              d="M0 42 L26 20 L48 32 L78 12 L120 34 L120 42 Z"
              className="fill-violet-300/45 dark:fill-violet-400/25"
            />
            <path
              d="M12 36 C42 36, 68 8, 108 8"
              fill="none"
              className="stroke-violet-500/55 dark:stroke-violet-300/60"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};
