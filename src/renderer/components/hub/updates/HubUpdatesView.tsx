import React from 'react';
import { RefreshCw, Download, RotateCw, Loader2, ArrowUpRight, Copy, Check, X } from 'lucide-react';
import { HubUpdateStatusBar } from './HubUpdateStatusBar';
import { HubUpdateTimeline } from './HubUpdateTimeline';
import { HubToast } from '../HubToast';
import { useHubUpdates } from './useHubUpdates';
import { cn } from '@/lib/utils';

interface HubUpdatesViewProps {
  onUpdateSeen?: () => void;
}

const SOFT_BUTTON_CLS =
  'h-9 inline-flex items-center gap-2 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-surface-container text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.26),inset_0_1px_0_rgba(255,255,255,0.04)] border border-outline-variant/25 dark:border-white/[0.06] hover:bg-white dark:hover:bg-[#2b2f3a] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-55';

const SOFT_BLUE_BUTTON_CLS =
  'h-9 inline-flex items-center gap-2 px-3.5 rounded-xl text-xs font-medium bg-blue-500/[0.1] dark:bg-blue-400/[0.16] text-blue-600/90 dark:text-blue-300 hover:bg-blue-500/[0.16] dark:hover:bg-blue-400/[0.24] active:scale-[0.98] transition-all cursor-pointer';

export const HubUpdatesView: React.FC<HubUpdatesViewProps> = ({ onUpdateSeen }) => {
  const {
    releases,
    latestRelease,
    hasUpdate,
    isChecking,
    lastCheckedTime,
    checkError,
    inAppUpdate,
    inAppVersion,
    installState,
    downloadProgress,
    installError,
    failedLinkUrl,
    copiedLink,
    toast,
    dismissToast,
    dismissFailedLink,
    loadReleases,
    handleInstallInApp,
    handleRestartApp,
    handleOpenUrl,
    handleCopyFallbackUrl,
  } = useHubUpdates(onUpdateSeen);

  const targetVersion = inAppVersion || latestRelease?.version;
  const releaseTargetUrl = latestRelease?.downloadUrl || latestRelease?.htmlUrl;

  return (
    <div className="flex flex-col w-full px-8 pt-6 pb-12 max-w-5xl mx-auto">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
          Updates
        </h1>

        <div className="flex items-center gap-2">
          {installState === 'ready_to_restart' ? (
            <button type="button" onClick={handleRestartApp} className={SOFT_BLUE_BUTTON_CLS}>
              <RotateCw className="h-3.5 w-3.5" />
              <span>Restart to update</span>
            </button>
          ) : installState === 'downloading' ? (
            <span className="h-9 inline-flex items-center gap-2 px-3.5 rounded-xl text-xs font-medium bg-blue-500/[0.1] dark:bg-blue-400/[0.16] text-blue-600/90 dark:text-blue-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>
                {downloadProgress !== null ? `Updating ${downloadProgress}%` : 'Downloading...'}
              </span>
            </span>
          ) : (
            <>
              <button
                type="button"
                disabled={isChecking}
                onClick={() => loadReleases(true)}
                className={SOFT_BUTTON_CLS}
              >
                <RefreshCw className={cn('h-3.5 w-3.5 shrink-0', isChecking && 'animate-spin')} />
                <span>{isChecking ? 'Checking...' : 'Check now'}</span>
              </button>

              {inAppUpdate && targetVersion ? (
                <button type="button" onClick={handleInstallInApp} className={SOFT_BLUE_BUTTON_CLS}>
                  <Download className="h-3.5 w-3.5" />
                  <span>Update to {targetVersion}</span>
                </button>
              ) : (
                hasUpdate &&
                targetVersion &&
                releaseTargetUrl && (
                  <button
                    type="button"
                    onClick={() => handleOpenUrl(releaseTargetUrl)}
                    className={SOFT_BLUE_BUTTON_CLS}
                  >
                    <span>Download {targetVersion}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )
              )}
            </>
          )}
        </div>
      </header>

      <HubUpdateStatusBar
        latestRelease={latestRelease}
        hasUpdate={hasUpdate}
        hasInAppUpdate={Boolean(inAppUpdate)}
        inAppVersion={inAppVersion}
        installState={installState}
        downloadProgress={downloadProgress}
        installError={installError}
        lastCheckedTime={lastCheckedTime}
        checkError={checkError}
        onOpenReleaseUrl={handleOpenUrl}
      />

      {failedLinkUrl && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/50 text-xs text-blue-900 dark:text-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-medium">Could not open your browser automatically.</p>
            <p className="text-[11px] opacity-80 truncate font-mono mt-0.5">{failedLinkUrl}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyFallbackUrl}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-surface-container-lowest border border-blue-200/80 dark:border-blue-700/60 text-blue-700 dark:text-blue-200 hover:bg-blue-100/60 dark:hover:bg-blue-900/50 text-[11px] font-medium cursor-pointer"
            >
              {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copiedLink ? 'Copied!' : 'Copy link'}</span>
            </button>
            <button
              type="button"
              onClick={dismissFailedLink}
              aria-label="Dismiss notice"
              className="p-1 rounded-lg hover:bg-blue-100/60 dark:hover:bg-blue-900/40 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-7 pt-5 border-t border-slate-900/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <h2 className="text-xs font-semibold text-on-surface">Release History</h2>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {releases.length}
          </span>
        </div>
        <p className="text-[11.5px] text-slate-400 dark:text-slate-500">
          What&apos;s been added, improved, and fixed in each release.
        </p>
      </div>

      <HubUpdateTimeline releases={releases} onOpenUrl={handleOpenUrl} />

      <HubToast toast={toast} onDismiss={dismissToast} />
    </div>
  );
};
