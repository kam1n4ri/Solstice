import React from 'react';
import { RefreshCw, ArrowUpRight, Download, RotateCw, Loader2 } from 'lucide-react';
import { CURRENT_APP_VERSION, ReleaseNote } from '@/lib/hub/updatesService';
import { cn } from '@/lib/utils';

export type UpdateInstallState = 'idle' | 'downloading' | 'ready_to_restart';

interface HubUpdatesHeroProps {
  latestRelease: ReleaseNote | null;
  hasUpdate: boolean;
  hasInAppUpdate: boolean;
  inAppVersion?: string;
  installState: UpdateInstallState;
  downloadProgress: number | null;
  installError: string | null;
  isChecking: boolean;
  lastCheckedTime: string | null;
  checkError?: string | null;
  onCheckForUpdates: () => void;
  onInstallInApp: () => void;
  onRestartApp: () => void;
  onOpenReleaseUrl: (url: string) => void;
}

export const HubUpdatesHero: React.FC<HubUpdatesHeroProps> = ({
  latestRelease,
  hasUpdate,
  hasInAppUpdate,
  inAppVersion,
  installState,
  downloadProgress,
  installError,
  isChecking,
  lastCheckedTime,
  checkError,
  onCheckForUpdates,
  onInstallInApp,
  onRestartApp,
  onOpenReleaseUrl,
}) => {
  const versionNum = CURRENT_APP_VERSION.replace(/^v/, '');
  const releaseTargetUrl = latestRelease?.downloadUrl || latestRelease?.htmlUrl;
  const targetVersion = inAppVersion || latestRelease?.version;
  const showUpdateAvailable = hasUpdate || hasInAppUpdate;

  return (
    <section className="rounded-2xl bg-surface-container-low/60 border border-outline-variant/25 p-5 mb-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-sm font-semibold text-on-surface tracking-tight">
              Solstice {versionNum}
            </span>

            {installState === 'ready_to_restart' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40">
                Ready to restart
              </span>
            ) : showUpdateAvailable && targetVersion ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-50/80 dark:bg-blue-950/40 text-blue-700/90 dark:text-blue-300 border border-blue-200/50 dark:border-blue-800/40">
                {targetVersion} available
              </span>
            ) : checkError ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-surface-container text-on-surface-variant border border-outline-variant/25">
                Offline cache
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40">
                Up to date
              </span>
            )}
          </div>

          <p className="text-[11px] text-outline mt-1">
            {checkError
              ? `Could not reach GitHub (${checkError})`
              : lastCheckedTime
              ? `Last checked at ${lastCheckedTime}`
              : 'Checks automatically when you open Solstice'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {installState === 'ready_to_restart' ? (
            <button
              type="button"
              onClick={onRestartApp}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Restart to update</span>
            </button>
          ) : installState === 'downloading' ? (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-blue-50/70 dark:bg-blue-950/40 text-blue-700/90 dark:text-blue-300 border border-blue-200/50 dark:border-blue-800/40">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>
                {downloadProgress !== null ? `Updating ${downloadProgress}%` : 'Downloading update...'}
              </span>
            </span>
          ) : (
            <>
              <button
                type="button"
                disabled={isChecking}
                onClick={onCheckForUpdates}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/25 transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={cn('h-3 w-3', isChecking && 'animate-spin')} />
                <span>{isChecking ? 'Checking...' : 'Check now'}</span>
              </button>

              {hasInAppUpdate && targetVersion ? (
                <button
                  type="button"
                  onClick={onInstallInApp}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-blue-50/80 dark:bg-blue-950/40 text-blue-700/90 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Update to {targetVersion}</span>
                </button>
              ) : (
                hasUpdate &&
                targetVersion &&
                releaseTargetUrl && (
                  <button
                    type="button"
                    onClick={() => onOpenReleaseUrl(releaseTargetUrl)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-blue-50/80 dark:bg-blue-950/40 text-blue-700/90 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                  >
                    <span>Download {targetVersion}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )
              )}
            </>
          )}
        </div>
      </div>

      {installState === 'downloading' && (
        <div className="space-y-1.5 pt-1">
          <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-400/80 dark:bg-blue-400/70 transition-all duration-200"
              style={{ width: `${downloadProgress ?? 25}%` }}
            />
          </div>
          <p className="text-[11px] text-outline">
            Downloading and verifying update inside Solstice...
          </p>
        </div>
      )}

      {installError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-800/50 text-xs text-rose-700/90 dark:text-rose-300">
          <span>Could not finish automatic install ({installError}).</span>
          {releaseTargetUrl && (
            <button
              type="button"
              onClick={() => onOpenReleaseUrl(releaseTargetUrl)}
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
