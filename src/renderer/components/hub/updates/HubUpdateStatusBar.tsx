import React from 'react';
import { ArrowUpRight, CheckCircle2, Download, Loader2, RotateCw, WifiOff } from 'lucide-react';
import { CURRENT_APP_VERSION, ReleaseNote } from '@/lib/hub/updatesService';
import { cn } from '@/lib/utils';

export type UpdateInstallState = 'idle' | 'downloading' | 'ready_to_restart';

interface HubUpdateStatusBarProps {
  latestRelease: ReleaseNote | null;
  hasUpdate: boolean;
  hasInAppUpdate: boolean;
  isChecking: boolean;
  inAppVersion?: string;
  inAppError?: string | null;
  installState: UpdateInstallState;
  downloadProgress: number | null;
  installError: string | null;
  lastCheckedTime: string | null;
  checkError?: string | null;
  onRetryCheck: () => void;
  onOpenReleaseUrl: (url: string) => void;
  onManualDownload: (url: string) => void;
}

/** Calm elevated status strip displaying the installed version, check state, and download progress. */
export const HubUpdateStatusBar: React.FC<HubUpdateStatusBarProps> = ({
  latestRelease,
  hasUpdate,
  hasInAppUpdate,
  isChecking,
  inAppVersion,
  inAppError,
  installState,
  downloadProgress,
  installError,
  lastCheckedTime,
  checkError,
  onRetryCheck,
  onOpenReleaseUrl,
  onManualDownload,
}) => {
  const versionNum = CURRENT_APP_VERSION.replace(/^v/, '');
  const releaseTargetUrl = latestRelease?.downloadUrl || latestRelease?.htmlUrl;
  const targetVersion = inAppVersion || latestRelease?.version;
  const showUpdateAvailable = hasUpdate || hasInAppUpdate;
  const isAccent = installState !== 'idle' || showUpdateAvailable;

  return (
    <section className="mb-7 rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] px-5 py-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className={cn(
              'h-10 w-10 rounded-xl flex items-center justify-center shrink-0',
              isAccent
                ? 'bg-blue-500/[0.08] dark:bg-blue-400/[0.14] text-blue-600/90 dark:text-blue-300'
                : 'bg-slate-900/[0.04] dark:bg-[#313138] text-slate-500 dark:text-[#b4b4c0]'
            )}
          >
            {installState === 'downloading' ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : installState === 'ready_to_restart' ? (
              <RotateCw className="h-4.5 w-4.5" />
            ) : showUpdateAvailable ? (
              <Download className="h-4.5 w-4.5" />
            ) : checkError ? (
              <WifiOff className="h-4.5 w-4.5" />
            ) : (
              <CheckCircle2 className="h-4.5 w-4.5" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13.5px] font-semibold text-on-surface tracking-[-0.01em]">
                Solstice {versionNum}
              </span>

              {installState === 'ready_to_restart' ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/[0.08] dark:bg-blue-400/[0.14] text-blue-600/90 dark:text-blue-300">
                  Ready to restart
                </span>
              ) : installState === 'downloading' ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/[0.08] dark:bg-blue-400/[0.14] text-blue-600/90 dark:text-blue-300">
                  {downloadProgress !== null ? `Downloading ${downloadProgress}%` : 'Downloading...'}
                </span>
              ) : showUpdateAvailable && targetVersion ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/[0.08] dark:bg-blue-400/[0.14] text-blue-600/90 dark:text-blue-300">
                  {targetVersion} available
                </span>
              ) : checkError ? (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-900/[0.045] dark:bg-[#313138] text-slate-500 dark:text-[#9898a6]">
                  Offline cache
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-900/[0.045] dark:bg-[#313138] text-slate-600 dark:text-[#d4d4dc]">
                  Up to date
                </span>
              )}
            </div>

            <p className="text-[11.5px] text-slate-400 dark:text-[#868692] mt-0.5 truncate">
              {checkError
                ? `Could not reach GitHub (${checkError})`
                : lastCheckedTime
                ? `Last checked at ${lastCheckedTime}`
                : 'Checks automatically when you open Solstice'}
            </p>
          </div>
        </div>

        {latestRelease?.htmlUrl && (
          <button
            type="button"
            onClick={() => onOpenReleaseUrl(latestRelease.htmlUrl!)}
            className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-400 hover:text-on-surface transition-colors cursor-pointer shrink-0 self-start sm:self-center"
          >
            <span>GitHub Releases</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {installState === 'downloading' && (
        <div className="space-y-1.5 pt-1">
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-400/80 dark:bg-blue-400/70 transition-all duration-200"
              style={{ width: `${downloadProgress ?? 25}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Downloading and verifying update inside Solstice...
          </p>
        </div>
      )}

      {!isChecking && hasUpdate && !hasInAppUpdate && inAppError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900/[0.03] dark:bg-[#1e1e22] text-xs text-slate-600 dark:text-[#b4b4c0]">
          <span>
            Automatic in-app update check couldn&apos;t finish ({inAppError}).
          </span>
          <button
            type="button"
            onClick={onRetryCheck}
            className="inline-flex items-center gap-1 font-medium text-on-surface underline underline-offset-2 shrink-0 cursor-pointer"
          >
            <span>Retry automatic check</span>
          </button>
        </div>
      )}

      {installError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50/85 dark:bg-rose-500/15 border border-rose-200/70 dark:border-transparent text-xs text-rose-700/90 dark:text-rose-300">
          <span>Could not finish automatic install ({installError}).</span>
          {releaseTargetUrl && (
            <button
              type="button"
              onClick={() => onManualDownload(releaseTargetUrl)}
              className="inline-flex items-center gap-1 font-medium underline underline-offset-2 shrink-0 cursor-pointer"
            >
              <span>Download installer instead</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </section>
  );
};
