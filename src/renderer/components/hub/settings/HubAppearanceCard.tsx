import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ThemeOption = 'light' | 'dark' | 'system';

interface HubAppearanceSelectorProps {
  theme: ThemeOption;
  onSelectTheme: (option: ThemeOption) => void;
}

const THEME_CARDS: Array<{ id: ThemeOption; label: string; hint: string }> = [
  { id: 'light', label: 'Light', hint: 'Soft paper tones' },
  { id: 'dark', label: 'Dark', hint: 'Low-glare studio' },
  { id: 'system', label: 'System', hint: 'Matches device' },
];

const ThemeMiniPreview: React.FC<{ id: ThemeOption }> = ({ id }) => {
  if (id === 'system') {
    return (
      <div className="h-20 rounded-xl overflow-hidden border border-outline-variant/20 dark:border-white/[0.08] mb-3 flex">
        <div className="w-1/2 bg-[#eef1f6] p-2 flex gap-1.5">
          <div className="w-3 rounded-md bg-white/80 h-full p-0.5 space-y-1">
            <div className="h-1 w-1.5 rounded-full bg-slate-300" />
            <div className="h-1 w-2 rounded-full bg-slate-200" />
          </div>
          <div className="flex-1 rounded-lg bg-[#f6f8fb] border border-slate-200/70 p-1.5 space-y-1.5">
            <div className="h-1.5 w-6 rounded-full bg-slate-300" />
            <div className="h-5 rounded-md bg-white border border-slate-200/70" />
          </div>
        </div>
        <div className="w-1/2 bg-[#16171c] p-2 flex gap-1.5">
          <div className="flex-1 rounded-lg bg-[#1c1e24] border border-white/[0.06] p-1.5 space-y-1.5">
            <div className="h-1.5 w-6 rounded-full bg-zinc-400" />
            <div className="h-5 rounded-md bg-[#242730] border border-white/[0.06]" />
          </div>
        </div>
      </div>
    );
  }

  const isDark = id === 'dark';
  return (
    <div
      className={cn(
        'h-20 rounded-xl overflow-hidden border mb-3 p-2 flex gap-2',
        isDark ? 'bg-[#16171c] border-white/[0.07]' : 'bg-[#eef1f6] border-outline-variant/20'
      )}
    >
      <div className={cn('w-6 rounded-lg p-1.5 space-y-1.5', isDark ? 'bg-[#16171c]' : 'bg-white/80')}>
        <div className={cn('h-1.5 w-3 rounded-full', isDark ? 'bg-zinc-400' : 'bg-slate-400/70')} />
        <div className={cn('h-1 w-2.5 rounded-full', isDark ? 'bg-zinc-600' : 'bg-slate-200')} />
        <div className={cn('h-1 w-3 rounded-full', isDark ? 'bg-zinc-600' : 'bg-slate-200')} />
      </div>
      <div
        className={cn(
          'flex-1 rounded-lg p-2 space-y-1.5 border',
          isDark ? 'bg-[#1c1e24] border-white/[0.06]' : 'bg-[#f6f8fb] border-slate-200/75'
        )}
      >
        <div className={cn('h-1.5 w-9 rounded-full', isDark ? 'bg-zinc-400' : 'bg-slate-400/70')} />
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <div
            className={cn(
              'h-6 rounded-md border',
              isDark ? 'bg-[#242730] border-white/[0.06]' : 'bg-white border-slate-200/70'
            )}
          />
          <div
            className={cn(
              'h-6 rounded-md border',
              isDark ? 'bg-[#242730] border-white/[0.06]' : 'bg-white border-slate-200/70'
            )}
          />
        </div>
      </div>
    </div>
  );
};

/** Three elevated theme selector cards rendered directly on the Hub canvas. */
export const HubAppearanceCard: React.FC<HubAppearanceSelectorProps> = ({
  theme,
  onSelectTheme,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      {THEME_CARDS.map((opt) => {
        const isSelected = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelectTheme(opt.id)}
            className={cn(
              'group text-left p-3.5 rounded-2xl border transition-all active:scale-[0.985] cursor-pointer',
              'bg-surface-container-lowest dark:bg-[#242730]',
              isSelected
                ? 'border-slate-900/[0.12] dark:border-white/[0.16] shadow-[0_6px_18px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.36)]'
                : 'border-outline-variant/20 dark:border-white/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.24)] hover:shadow-[0_4px_12px_-4px_rgba(15,23,42,0.08)] hover:border-outline-variant/35 dark:hover:border-white/[0.11]'
            )}
          >
            <ThemeMiniPreview id={opt.id} />

            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-on-surface">{opt.label}</p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">{opt.hint}</p>
              </div>
              {isSelected && (
                <span className="h-5 w-5 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.12] text-on-surface flex items-center justify-center shrink-0">
                  <Check className="h-3 w-3" />
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};
