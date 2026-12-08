import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CURRENT_APP_VERSION } from '@/lib/hub/updatesService';
import { HubAppearanceCard, ThemeOption } from './HubAppearanceCard';
import { HubWorkspaceStorageCard, WorkspaceStorageData } from './HubWorkspaceStorageCard';
import { HubToast, HubToastMessage } from '../HubToast';

interface HubSettingsViewProps {
  onOpenUpdates: () => void;
}

const ELEVATED_PILL_CLS =
  'h-9 inline-flex items-center gap-2 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-surface-container text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.26),inset_0_1px_0_rgba(255,255,255,0.04)] border border-outline-variant/25 dark:border-white/[0.06] hover:bg-white dark:hover:bg-[#2b2f3a] active:scale-[0.98] transition-all cursor-pointer';

function applyThemeClass(selected: ThemeOption) {
  const isDark =
    selected === 'dark' ||
    (selected === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', isDark);
}

export const HubSettingsView: React.FC<HubSettingsViewProps> = ({ onOpenUpdates }) => {
  const [theme, setTheme] = useState<ThemeOption>(() => {
    return (localStorage.getItem('solstice-theme') as ThemeOption) || 'light';
  });
  const [storageInfo, setStorageInfo] = useState<WorkspaceStorageData | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [toast, setToast] = useState<HubToastMessage | null>(null);

  const spinTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  const loadStorageInfo = useCallback(() => {
    window.solsticeAPI?.getStorageInfo?.().then(setStorageInfo).catch(() => {});
  }, []);

  useEffect(() => {
    loadStorageInfo();
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [loadStorageInfo]);

  const handleRefreshStorage = () => {
    setIsSpinning(true);
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => setIsSpinning(false), 500);
    loadStorageInfo();
  };

  const handleSelectTheme = (selected: ThemeOption) => {
    if (selected === theme) return;
    setTheme(selected);
    localStorage.setItem('solstice-theme', selected);
    applyThemeClass(selected);
  };

  const handleCopyPath = async () => {
    const pathToCopy = storageInfo?.rootPath || '~/Documents/Solstice';
    try {
      await navigator.clipboard.writeText(pathToCopy);
      setCopiedPath(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedPath(false), 1800);
      showToast('Workspace folder path copied.');
    } catch {
      showToast('Could not copy folder path.', 'error');
    }
  };

  return (
    <div className="flex flex-col w-full px-8 pt-6 pb-12 max-w-5xl mx-auto">
      <header className="mb-8">
        <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
          Settings
        </h1>
      </header>

      {/* Appearance */}
      <section className="pb-9 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5 lg:gap-10">
        <div>
          <h2 className="text-sm font-semibold text-on-surface tracking-[-0.01em]">
            Appearance
          </h2>
          <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
            Choose how Solstice looks across every window.
          </p>
        </div>

        <HubAppearanceCard theme={theme} onSelectTheme={handleSelectTheme} />
      </section>

      {/* Workspace Storage */}
      <section className="py-9 border-t border-slate-900/[0.06] dark:border-white/[0.07] grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5 lg:gap-10">
        <div>
          <h2 className="text-sm font-semibold text-on-surface tracking-[-0.01em]">
            Workspace Storage
          </h2>
          <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
            Working copies stay in this folder so your original external files remain untouched.
          </p>
        </div>

        <HubWorkspaceStorageCard
          storageInfo={storageInfo}
          isSpinning={isSpinning}
          onRefresh={handleRefreshStorage}
          onOpenFolder={() => window.solsticeAPI?.openSolsticeFolder?.()}
          onCopyPath={handleCopyPath}
          copiedPath={copiedPath}
        />
      </section>

      {/* About Solstice */}
      <section className="pt-9 border-t border-slate-900/[0.06] dark:border-white/[0.07] grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-5 lg:gap-10 items-center">
        <div>
          <h2 className="text-sm font-semibold text-on-surface tracking-[-0.01em]">
            About Solstice
          </h2>
          <p className="text-xs text-on-surface-variant mt-1">
            Installed version and updates.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-sm font-medium text-on-surface">Solstice</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg font-mono text-[11px] font-medium bg-slate-900/[0.045] dark:bg-white/[0.08] text-slate-600 dark:text-slate-300">
              {CURRENT_APP_VERSION}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenUpdates}
            className={ELEVATED_PILL_CLS}
          >
            <span>Check for Updates</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </section>

      <HubToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};
