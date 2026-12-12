import React from 'react';
import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PdfToolIllustrationProps {
  toolId: string;
  tall?: boolean;
  compact?: boolean;
  FallbackIcon: React.ComponentType<{ className?: string }>;
}

/**
 * Minimal monochrome bento visual marks inspired by clean typographic & geometric diagrams.
 * Includes a concentric-ring fallback so future tools render cleanly out of the box.
 */
export const PdfToolIllustration: React.FC<PdfToolIllustrationProps> = ({
  toolId,
  tall = false,
  compact = false,
  FallbackIcon,
}) => {
  const stageHeight = tall
    ? 'h-44 sm:h-52'
    : compact
      ? 'h-[72px] scale-[0.86]'
      : 'h-24';

  if (toolId === 'organize') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="w-28 space-y-2 transition-transform duration-300 group-hover:scale-[1.03]">
          <div className="grid grid-cols-2 gap-2">
            <div className="h-5 rounded-md bg-slate-900/[0.08] dark:bg-white/[0.12] transition-transform duration-300 group-hover:-translate-x-0.5" />
            <div className="h-5 rounded-md bg-slate-900/[0.13] dark:bg-white/[0.18] transition-transform duration-300 group-hover:translate-x-0.5" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="h-5 col-span-2 rounded-md bg-slate-900/[0.06] dark:bg-white/[0.08]" />
            <div className="h-5 rounded-md bg-slate-900/[0.10] dark:bg-white/[0.14]" />
          </div>
          {tall && (
            <div className="grid grid-cols-2 gap-2">
              <div className="h-5 rounded-md bg-slate-900/[0.05] dark:bg-white/[0.06]" />
              <div className="h-5 rounded-md bg-slate-900/[0.08] dark:bg-white/[0.10]" />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (toolId === 'merge') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="relative w-24 h-16 flex items-center justify-center">
          <div className="w-11 h-14 rounded-lg bg-slate-900/[0.07] dark:bg-white/[0.11] -rotate-6 -translate-x-3 transition-transform duration-300 group-hover:-translate-x-1.5 group-hover:-rotate-2" />
          <div className="w-11 h-14 rounded-lg bg-slate-900/[0.14] dark:bg-white/[0.18] rotate-6 translate-x-3 -ml-5 transition-transform duration-300 group-hover:translate-x-1.5 group-hover:rotate-2 flex flex-col justify-center px-2 gap-1.5">
            <div className="h-1 w-5 rounded-full bg-white/80 dark:bg-white/40" />
            <div className="h-1 w-full rounded-full bg-white/55 dark:bg-white/25" />
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'split') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="flex flex-col items-center gap-1.5">
          <div className="w-20 h-6 rounded-t-lg rounded-b-xs bg-slate-900/[0.07] dark:bg-white/[0.12] transition-transform duration-300 group-hover:-translate-y-0.5" />
          <div className="w-24 border-t border-dashed border-slate-400/70 dark:border-white/[0.28]" />
          <div className="w-20 h-6 rounded-b-lg rounded-t-xs bg-slate-900/[0.11] dark:bg-white/[0.16] transition-transform duration-300 group-hover:translate-y-0.5" />
        </div>
      </div>
    );
  }

  if (toolId === 'convert') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="relative w-28 h-24 flex items-center justify-center">
          {/* Geometric landscape image block */}
          <div className="w-16 h-16 rounded-xl bg-slate-900/[0.07] dark:bg-white/[0.10] -translate-x-4 -translate-y-2 relative overflow-hidden p-2.5 flex flex-col justify-between transition-transform duration-300 group-hover:-translate-x-5">
            <div className="w-2.5 h-2.5 rounded-full bg-slate-900/[0.16] dark:bg-white/[0.25] self-end" />
            <svg viewBox="0 0 48 22" className="w-full h-5" fill="none" aria-hidden="true">
              <path
                d="M0 22 L15 7 L26 16 L35 10 L48 22 Z"
                className="fill-slate-900/[0.16] dark:fill-white/[0.22]"
              />
            </svg>
          </div>
          {/* Overlapping crisp dark sheet */}
          <div className="w-14 h-[72px] rounded-xl bg-white dark:bg-[#2b2f3a] border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_8px_20px_-6px_rgba(15,23,42,0.14)] translate-x-5 translate-y-2 p-2.5 flex flex-col justify-center gap-1.5 transition-transform duration-300 group-hover:translate-x-6">
            <div className="h-1.5 w-6 rounded-full bg-[#141416]/80 dark:bg-white/75" />
            <div className="h-1.5 w-full rounded-full bg-slate-900/[0.10] dark:bg-white/[0.16]" />
            <div className="h-1.5 w-4/5 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.12]" />
            <div className="h-1.5 w-2/3 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.10]" />
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'page-numbers') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="flex items-end gap-2">
          <div className="w-12 h-16 rounded-xl bg-slate-900/[0.06] dark:bg-white/[0.09] p-2 flex flex-col justify-between transition-transform duration-300 group-hover:-translate-y-0.5">
            <div className="space-y-1">
              <div className="h-1 w-full rounded-full bg-slate-900/[0.10] dark:bg-white/[0.16]" />
              <div className="h-1 w-4/5 rounded-full bg-slate-900/[0.07] dark:bg-white/[0.12]" />
            </div>
            <span className="self-end text-[9px] font-mono font-semibold text-slate-500 dark:text-slate-300 leading-none">
              01
            </span>
          </div>
          <div className="w-12 h-16 rounded-xl bg-white dark:bg-[#2b2f3a] border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_6px_16px_-6px_rgba(15,23,42,0.12)] p-2 flex flex-col justify-between transition-transform duration-300 group-hover:-translate-y-1">
            <div className="space-y-1">
              <div className="h-1 w-full rounded-full bg-slate-900/[0.10] dark:bg-white/[0.16]" />
              <div className="h-1 w-3/4 rounded-full bg-slate-900/[0.07] dark:bg-white/[0.12]" />
            </div>
            <span className="self-end text-[9px] font-mono font-semibold text-on-surface leading-none">
              02
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'watermark') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="relative w-24 h-16 rounded-xl bg-slate-900/[0.045] dark:bg-white/[0.06] p-3 flex flex-col justify-between overflow-hidden">
          <div className="space-y-1.5">
            <div className="h-1.5 w-12 rounded-full bg-slate-900/[0.10] dark:bg-white/[0.14]" />
            <div className="h-1.5 w-full rounded-full bg-slate-900/[0.07] dark:bg-white/[0.10]" />
            <div className="h-1.5 w-4/5 rounded-full bg-slate-900/[0.07] dark:bg-white/[0.10]" />
          </div>
          {/* Clean frosted diagonal stamp overlay */}
          <div className="pointer-events-none absolute -inset-x-4 top-1/2 -translate-y-1/2 h-5 -rotate-12 bg-white/80 dark:bg-[#2b2f3a]/85 backdrop-blur-[2px] border-y border-slate-900/[0.07] dark:border-white/[0.10] flex items-center justify-center transition-transform duration-300 group-hover:-rotate-8">
            <div className="h-1 w-10 rounded-full bg-[#141416]/70 dark:bg-white/65" />
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'security') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="relative w-24 h-16 rounded-xl bg-slate-900/[0.055] dark:bg-white/[0.08] p-2.5 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="h-1.5 w-10 rounded-full bg-slate-900/[0.10] dark:bg-white/[0.14]" />
            <div className="h-1.5 w-full rounded-full bg-slate-900/[0.06] dark:bg-white/[0.09]" />
          </div>
          {/* Quiet masked passcode dots */}
          <div className="flex items-center gap-1">
            {[0, 1, 2, 3, 4].map((dot) => (
              <span
                key={dot}
                className="w-1.5 h-1.5 rounded-full bg-slate-900/[0.18] dark:bg-white/[0.25]"
              />
            ))}
          </div>
          {/* Elevated frosted lock seal */}
          <div className="absolute -right-2 -top-2 w-9 h-9 rounded-xl bg-white dark:bg-[#2b2f3a] border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_8px_18px_-6px_rgba(15,23,42,0.16)] flex items-center justify-center text-on-surface transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105">
            <Lock className="w-3.5 h-3.5 stroke-[2]" />
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'compress') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-10 rounded-full bg-slate-900/[0.10] dark:bg-white/[0.15] transition-transform duration-300 group-hover:translate-x-1" />
          <div className="w-12 h-16 rounded-xl bg-white dark:bg-[#2b2f3a] border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_6px_16px_-6px_rgba(15,23,42,0.12)] p-2 flex flex-col justify-center gap-1.5 transition-transform duration-300 group-hover:scale-95">
            <div className="h-1.5 w-6 rounded-full bg-[#141416]/75 dark:bg-white/75" />
            <div className="h-1 w-full rounded-full bg-slate-900/[0.10] dark:bg-white/[0.16]" />
            <div className="h-1 w-4/5 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.12]" />
          </div>
          <div className="w-2.5 h-10 rounded-full bg-slate-900/[0.10] dark:bg-white/[0.15] transition-transform duration-300 group-hover:-translate-x-1" />
        </div>
      </div>
    );
  }

  if (toolId === 'ocr') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="relative w-16 h-[74px] rounded-xl bg-white dark:bg-[#2b2f3a] border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_6px_16px_-6px_rgba(15,23,42,0.12)] p-2.5 flex flex-col justify-between overflow-hidden">
          <div className="space-y-1.5">
            <div className="h-1.5 w-7 rounded-full bg-[#141416]/75 dark:bg-white/75" />
            <div className="h-1 w-full rounded-full bg-slate-900/[0.12] dark:bg-white/[0.18]" />
            <div className="h-1 w-4/5 rounded-full bg-slate-900/[0.10] dark:bg-white/[0.14]" />
          </div>
          <div className="h-0.5 w-full rounded-full bg-[#141416]/60 dark:bg-white/60 transition-transform duration-300 group-hover:-translate-y-1" />
          <div className="space-y-1.5 opacity-45">
            <div className="h-1 w-full rounded-full bg-slate-900/[0.12] dark:bg-white/[0.18]" />
            <div className="h-1 w-2/3 rounded-full bg-slate-900/[0.10] dark:bg-white/[0.14]" />
          </div>
        </div>
      </div>
    );
  }

  if (toolId === 'redact') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="w-24 h-16 rounded-xl bg-slate-900/[0.045] dark:bg-white/[0.06] p-3 flex flex-col justify-between">
          <div className="h-1.5 w-10 rounded-full bg-slate-900/[0.12] dark:bg-white/[0.16]" />
          <div className="h-3 w-full rounded-md bg-[#141416] dark:bg-white transition-transform duration-300 group-hover:scale-x-105" />
          <div className="h-1.5 w-3/4 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.12]" />
        </div>
      </div>
    );
  }

  if (toolId === 'pdf-to-docs') {
    return (
      <div className={cn('w-full flex items-center justify-center', stageHeight)}>
        <div className="relative w-28 h-20 flex items-center justify-center">
          <div className="w-12 h-16 rounded-xl bg-slate-900/[0.06] dark:bg-white/[0.09] -translate-x-5 p-2 flex flex-col justify-between transition-transform duration-300 group-hover:-translate-x-6">
            <div className="h-1.5 w-5 rounded-full bg-slate-900/[0.16] dark:bg-white/[0.22]" />
            <div className="space-y-1">
              <div className="h-1 w-full rounded-full bg-slate-900/[0.10] dark:bg-white/[0.14]" />
              <div className="h-1 w-4/5 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.12]" />
            </div>
          </div>
          <div className="w-14 h-[70px] rounded-xl bg-white dark:bg-[#2b2f3a] border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_8px_20px_-6px_rgba(15,23,42,0.14)] translate-x-4 p-2.5 flex flex-col justify-between transition-transform duration-300 group-hover:translate-x-5">
            <div className="h-2 w-7 rounded-full bg-[#141416]/80 dark:bg-white/80" />
            <div className="space-y-1.5">
              <div className="h-1 w-full rounded-full bg-slate-900/[0.12] dark:bg-white/[0.18]" />
              <div className="h-1 w-5/6 rounded-full bg-slate-900/[0.10] dark:bg-white/[0.15]" />
              <div className="h-1 w-2/3 rounded-full bg-slate-900/[0.08] dark:bg-white/[0.12]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('w-full flex items-center justify-center', stageHeight)}>
      <div className="w-20 h-20 rounded-full border border-slate-900/[0.06] dark:border-white/[0.08] flex items-center justify-center">
        <div className="w-12 h-12 rounded-2xl bg-slate-900/[0.05] dark:bg-white/[0.08] flex items-center justify-center text-on-surface transition-transform duration-300 group-hover:scale-105">
          <FallbackIcon className="w-5 h-5 stroke-[1.75]" />
        </div>
      </div>
    </div>
  );
};
