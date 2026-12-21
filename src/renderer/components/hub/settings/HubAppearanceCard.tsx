import React from 'react';
import { Check } from 'lucide-react';
import { ThemePreference, useThemePreference } from '@/lib/themeService';
import { cn } from '@/lib/utils';

interface ThemeOption {
  id: ThemePreference;
  label: string;
  caption: string;
}

const THEME_OPTIONS: ThemeOption[] = [
  { id: 'light', label: 'Light', caption: 'Crisp pale studio' },
  { id: 'dark', label: 'Dark', caption: 'Matte graphite' },
  { id: 'system', label: 'System', caption: 'Match device' },
];

const MiniWindowPreview: React.FC<{ variant: ThemePreference }> = ({ variant }) => {
  if (variant === 'light') {
    return (
      <div className="h-20 w-full rounded-xl bg-[#eef0f3] p-1.5 flex gap-1.5 overflow-hidden">
        <div className="w-8 shrink-0 flex flex-col gap-1.5 pt-1 px-0.5">
          <div className="h-1.5 w-5 rounded-full bg-[#141416]/75" />
          <div className="h-2.5 w-full rounded-md bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)]" />
          <div className="h-2 w-4/5 rounded-md bg-slate-900/[0.06]" />
          <div className="h-2 w-3/4 rounded-md bg-slate-900/[0.06]" />
        </div>
        <div className="flex-1 rounded-lg bg-[#f6f8fb] p-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="h-1.5 w-8 rounded-full bg-[#141416]/65" />
            <div className="h-2.5 w-12 rounded-md bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)]" />
          </div>
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            <div className="rounded-md bg-[#e6effd]" />
            <div className="rounded-md bg-[#f8dce5]" />
            <div className="rounded-md bg-[#eae0fa]" />
          </div>
          <div className="h-3 rounded-md bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]" />
        </div>
      </div>
    );
  }

  if (variant === 'dark') {
    return (
      <div className="h-20 w-full rounded-xl bg-[#141416] p-1.5 flex gap-1.5 overflow-hidden">
        <div className="w-8 shrink-0 flex flex-col gap-1.5 pt-1 px-0.5">
          <div className="h-1.5 w-5 rounded-full bg-white/80" />
          <div className="h-2.5 w-full rounded-md bg-[#2a2a30]" />
          <div className="h-2 w-4/5 rounded-md bg-white/[0.06]" />
          <div className="h-2 w-3/4 rounded-md bg-white/[0.06]" />
        </div>
        <div className="flex-1 rounded-lg bg-[#1b1b1e] p-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="h-1.5 w-8 rounded-full bg-white/75" />
            <div className="h-2.5 w-12 rounded-md bg-[#27272c]" />
          </div>
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            <div className="rounded-md bg-[#222833]" />
            <div className="rounded-md bg-[#2e2228]" />
            <div className="rounded-md bg-[#282334]" />
          </div>
          <div className="h-3 rounded-md bg-[#252529]" />
        </div>
      </div>
    );
  }

  // System split preview (half Light, half Matte Graphite Dark)
  return (
    <div className="relative h-20 w-full rounded-xl overflow-hidden flex">
      <div className="w-1/2 h-full bg-[#eef0f3] p-1.5 pr-0 flex gap-1.5 overflow-hidden">
        <div className="w-7 shrink-0 flex flex-col gap-1.5 pt-1">
          <div className="h-1.5 w-4 rounded-full bg-[#141416]/75" />
          <div className="h-2.5 w-full rounded-md bg-white" />
          <div className="h-2 w-4/5 rounded-md bg-slate-900/[0.06]" />
        </div>
        <div className="flex-1 rounded-l-lg bg-[#f6f8fb] p-1.5 pr-0 flex flex-col gap-1.5">
          <div className="h-1.5 w-7 rounded-full bg-[#141416]/65" />
          <div className="flex-1 rounded-l-md bg-[#e6effd]" />
          <div className="h-3 rounded-l-md bg-white" />
        </div>
      </div>

      <div className="w-1/2 h-full bg-[#141416] p-1.5 pl-0 flex overflow-hidden">
        <div className="flex-1 rounded-r-lg bg-[#1b1b1e] p-1.5 pl-1 flex flex-col gap-1.5">
          <div className="h-2.5 w-10 rounded-md bg-[#27272c] self-end" />
          <div className="flex-1 rounded-r-md bg-[#282334]" />
          <div className="h-3 rounded-r-md bg-[#252529]" />
        </div>
      </div>
    </div>
  );
};

/** Clean visual Light / Dark / System appearance selector for Hub Settings. */
export const HubAppearanceCard: React.FC = () => {
  const [preference, setPreference] = useThemePreference();

  return (
    <div className="rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] p-4">
      <div
        role="radiogroup"
        aria-label="Appearance theme"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        {THEME_OPTIONS.map((option) => {
          const active = preference === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setPreference(option.id)}
              className={cn(
                'group flex flex-col gap-2.5 p-2 rounded-2xl text-left transition-all duration-150 cursor-pointer outline-none active:scale-[0.985]',
                active
                  ? 'bg-[#f6f8fb] dark:bg-[#313137] ring-2 ring-[#141416]/80 dark:ring-white/75'
                  : 'bg-transparent hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04]'
              )}
            >
              <MiniWindowPreview variant={option.id} />

              <div className="px-1.5 pb-0.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-on-surface leading-tight">
                    {option.label}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-[#868692] leading-tight mt-0.5 truncate">
                    {option.caption}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className={cn(
                    'h-4.5 w-4.5 rounded-full flex items-center justify-center shrink-0 transition-all',
                    active
                      ? 'bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416] scale-100'
                      : 'bg-slate-900/[0.06] dark:bg-white/[0.07] text-transparent scale-90'
                  )}
                >
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
