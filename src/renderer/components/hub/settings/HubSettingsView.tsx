import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FolderOpen, RefreshCw, ArrowUpRight, Check } from 'lucide-react';
import { CURRENT_APP_VERSION } from '@/lib/hub/updatesService';
import { cn } from '@/lib/utils';

type ThemeOption = 'light' | 'dark' | 'system';

interface HubSettingsViewProps {
  onOpenUpdates: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const HubSettingsView: React.FC<HubSettingsViewProps> = ({ onOpenUpdates }) => {
  const [theme, setTheme] = useState<ThemeOption>(() => {
    return (localStorage.getItem('solstice-theme') as ThemeOption) || 'light';
  });
  const [storageInfo, setStorageInfo] = useState<{
    rootPath: string;
    totalBytes: number;
    fileCount: number;
  } | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const spinTimerRef = useRef<number | null>(null);

  const loadStorageInfo = useCallback(() => {
    window.solsticeAPI?.getStorageInfo?.().then(setStorageInfo).catch(() => {});
  }, []);

  useEffect(() => {
    loadStorageInfo();
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, [loadStorageInfo]);

  const handleRefreshStorage = () => {
    setIsSpinning(true);
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => setIsSpinning(false), 500);
    loadStorageInfo();
  };

  const handleSelectTheme = (selected: ThemeOption) => {
    setTheme(selected);
    localStorage.setItem('solstice-theme', selected);

    const isDark =
      selected === 'dark' ||
      (selected === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const themeCards: Array<{ id: ThemeOption; label: string; hint: string }> = [
    { id: 'light', label: 'Light', hint: 'Bright soft paper tones' },
    { id: 'dark', label: 'Dark', hint: 'Quiet low-glare studio' },
    { id: 'system', label: 'System', hint: 'Matches your device' },
  ];

  return (
    <div className="flex flex-col w-full px-7 pt-4 pb-12 max-w-4xl mx-auto">
      <header className="mb-8">
        <h1 className="text-xl font-semibold text-on-surface tracking-tight">Settings</h1>
      </header>

      <div className="space-y-9">
        {/* Appearance */}
        <section className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-on-surface">Appearance</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Choose how Solstice looks across all windows.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {themeCards.map((opt) => {
              const isSelected = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectTheme(opt.id)}
                  className={cn(
                    'group text-left p-3 rounded-2xl border transition-all active:scale-[0.98] cursor-pointer',
                    isSelected
                      ? 'bg-blue-50/45 dark:bg-blue-950/30 border-blue-200/90 dark:border-blue-700/60 shadow-[0_1px_4px_rgba(15,23,42,0.04)]'
                      : 'bg-surface-container-low/50 dark:bg-surface-container/50 border-outline-variant/25 dark:border-white/[0.08] hover:border-outline-variant/50 hover:bg-surface-container-low dark:hover:bg-surface-container/80'
                  )}
                >
                  {/* Miniature Theme Preview */}
                  <div className="h-16 rounded-xl overflow-hidden border border-outline-variant/20 mb-3 flex">
                    {opt.id === 'system' ? (
                      <>
                        <div className="w-1/2 bg-[#f3f4f6] p-2 flex gap-1.5">
                          <div className="w-3 rounded bg-white/90 h-full" />
                          <div className="flex-1 rounded bg-white p-1.5 space-y-1">
                            <div className="h-1.5 w-6 rounded-full bg-slate-300" />
                            <div className="h-1 w-8 rounded-full bg-slate-200" />
                          </div>
                        </div>
                        <div className="w-1/2 bg-[#0c0d12] p-2 flex gap-1.5">
                          <div className="flex-1 rounded bg-[#1c1f29] p-1.5 space-y-1">
                            <div className="h-1.5 w-6 rounded-full bg-zinc-400" />
                            <div className="h-1 w-8 rounded-full bg-zinc-600" />
                          </div>
                        </div>
                      </>
                    ) : opt.id === 'dark' ? (
                      <div className="w-full bg-[#0c0d12] p-2 flex gap-2">
                        <div className="w-6 rounded-md bg-[#14161d] p-1 space-y-1">
                          <div className="h-1 w-3 rounded-full bg-zinc-500" />
                          <div className="h-1 w-4 rounded-full bg-zinc-700" />
                        </div>
                        <div className="flex-1 rounded-lg bg-[#1c1f29] p-2 space-y-1.5">
                          <div className="h-1.5 w-10 rounded-full bg-zinc-300" />
                          <div className="h-1 w-14 rounded-full bg-zinc-600" />
                        </div>
                      </div>
                    ) : (
                      <div className="w-full bg-[#f3f4f6] p-2 flex gap-2">
                        <div className="w-6 rounded-md bg-white/80 p-1 space-y-1">
                          <div className="h-1 w-3 rounded-full bg-slate-300" />
                          <div className="h-1 w-4 rounded-full bg-slate-200" />
                        </div>
                        <div className="flex-1 rounded-lg bg-white p-2 space-y-1.5">
                          <div className="h-1.5 w-10 rounded-full bg-slate-400/70" />
                          <div className="h-1 w-14 rounded-full bg-slate-200" />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-on-surface">{opt.label}</p>
                      <p className="text-[11px] text-outline mt-0.5">{opt.hint}</p>
                    </div>
                    {isSelected && (
                      <span className="h-5 w-5 rounded-full bg-blue-100/80 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Workspace & Files */}
        <section className="pt-8 border-t border-outline-variant/15 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-on-surface">Workspace &amp; Files</h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Solstice saves working copies here so original external files stay untouched.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRefreshStorage}
                title="Refresh folder stats"
                aria-label="Refresh folder stats"
                className="p-2 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/25 active:scale-[0.97] transition-all cursor-pointer"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isSpinning && 'animate-spin')} />
              </button>
              <button
                type="button"
                onClick={() => window.solsticeAPI?.openSolsticeFolder?.()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-blue-50/75 dark:bg-blue-950/35 hover:bg-blue-100/75 dark:hover:bg-blue-900/45 text-blue-700/90 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Open Folder</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/20 text-xs">
            <span className="font-mono text-on-surface-variant truncate">
              {storageInfo?.rootPath || '~/Documents/Solstice'}
            </span>
            {storageInfo && (
              <span className="text-[11px] text-outline font-mono shrink-0">
                {storageInfo.fileCount} {storageInfo.fileCount === 1 ? 'file' : 'files'} &middot;{' '}
                {formatBytes(storageInfo.totalBytes)}
              </span>
            )}
          </div>
        </section>

        {/* About & Updates */}
        <section className="pt-8 border-t border-outline-variant/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-on-surface">About Solstice</h2>
            <p className="text-xs text-outline mt-0.5">
              Version <span className="font-mono text-on-surface-variant">{CURRENT_APP_VERSION}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenUpdates}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/25 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer self-start sm:self-auto"
          >
            <span>Open Updates</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </div>
    </div>
  );
};
