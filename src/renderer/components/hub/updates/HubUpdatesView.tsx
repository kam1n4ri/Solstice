import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Copy, Check, X } from 'lucide-react';
import {
  ReleaseNote,
  CURRENT_APP_VERSION,
  checkForUpdates,
  getCachedOrInitialReleases,
  markUpdateAsSeen,
  compareVersions,
} from '@/lib/hub/updatesService';
import {
  checkInAppUpdate,
  installInAppUpdate,
  restartAfterUpdate,
  Update,
} from '@/lib/hub/inAppUpdater';
import { HubUpdatesHero, UpdateInstallState } from './HubUpdatesHero';
import { HubUpdatePill } from './HubUpdatePill';

interface HubUpdatesViewProps {
  onUpdateSeen?: () => void;
}

export const HubUpdatesView: React.FC<HubUpdatesViewProps> = ({ onUpdateSeen }) => {
  const [releases, setReleases] = useState<ReleaseNote[]>(() => getCachedOrInitialReleases());
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckedTime, setLastCheckedTime] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [failedLinkUrl, setFailedLinkUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [inAppUpdate, setInAppUpdate] = useState<Update | null>(null);
  const [inAppVersion, setInAppVersion] = useState<string | undefined>(undefined);
  const [installState, setInstallState] = useState<UpdateInstallState>('idle');
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);
  const activeUpdateRef = useRef<Update | null>(null);

  const [openVersion, setOpenVersion] = useState<string | null>(() => {
    const initial = getCachedOrInitialReleases();
    return initial[0]?.version || CURRENT_APP_VERSION;
  });

  const latestRelease = releases[0] || null;
  const hasUpdate = Boolean(
    latestRelease && compareVersions(latestRelease.version, CURRENT_APP_VERSION) > 0
  );

  useEffect(() => {
    return () => {
      activeUpdateRef.current?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (latestRelease) {
      markUpdateAsSeen(latestRelease.version);
      onUpdateSeen?.();
    }
  }, [latestRelease, onUpdateSeen]);

  const loadReleases = useCallback(async () => {
    setIsChecking(true);
    setInstallError(null);
    try {
      const [notesResult, nativeCheck] = await Promise.all([
        checkForUpdates(),
        checkInAppUpdate(),
      ]);

      setReleases(notesResult.releases);
      setCheckError(notesResult.error || null);

      if (activeUpdateRef.current && activeUpdateRef.current !== nativeCheck.update) {
        activeUpdateRef.current.close().catch(() => {});
      }
      activeUpdateRef.current = nativeCheck.update;
      setInAppUpdate(nativeCheck.update);
      setInAppVersion(nativeCheck.version);

      if (notesResult.releases.length > 0) {
        setOpenVersion((prev) =>
          prev && notesResult.releases.some((r) => r.version === prev)
            ? prev
            : notesResult.releases[0].version
        );
      }
      if (!notesResult.error) {
        setLastCheckedTime(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      }
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    loadReleases();
  }, [loadReleases]);

  const handleInstallInApp = async () => {
    if (!inAppUpdate || installState !== 'idle') return;
    setInstallError(null);
    setInstallState('downloading');
    setDownloadProgress(0);
    try {
      await installInAppUpdate(inAppUpdate, setDownloadProgress);
      setInstallState('ready_to_restart');
    } catch (err) {
      setInstallState('idle');
      setDownloadProgress(null);
      setInstallError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleRestartApp = async () => {
    try {
      await restartAfterUpdate();
    } catch (err) {
      setInstallError(err instanceof Error ? err.message : 'Could not restart automatically');
    }
  };

  const handleOpenUrl = async (url: string) => {
    setFailedLinkUrl(null);
    setCopiedLink(false);
    try {
      if (window.solsticeAPI?.openExternalUrl) {
        const opened = await window.solsticeAPI.openExternalUrl(url);
        if (!opened) setFailedLinkUrl(url);
      } else {
        const win = window.open(url, '_blank', 'noopener,noreferrer');
        if (!win) setFailedLinkUrl(url);
      }
    } catch {
      setFailedLinkUrl(url);
    }
  };

  const handleCopyFallbackUrl = async () => {
    if (!failedLinkUrl) return;
    try {
      await navigator.clipboard.writeText(failedLinkUrl);
      setCopiedLink(true);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="flex flex-col w-full px-7 pt-4 pb-12 max-w-4xl mx-auto">
      <header className="mb-6">
        <h1 className="text-xl font-semibold text-on-surface tracking-tight">Updates</h1>
      </header>

      <HubUpdatesHero
        latestRelease={latestRelease}
        hasUpdate={hasUpdate}
        hasInAppUpdate={Boolean(inAppUpdate)}
        inAppVersion={inAppVersion}
        installState={installState}
        downloadProgress={downloadProgress}
        installError={installError}
        isChecking={isChecking}
        lastCheckedTime={lastCheckedTime}
        checkError={checkError}
        onCheckForUpdates={loadReleases}
        onInstallInApp={handleInstallInApp}
        onRestartApp={handleRestartApp}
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-lowest border border-blue-200/80 dark:border-blue-700/60 text-blue-700 dark:text-blue-200 hover:bg-blue-100/60 dark:hover:bg-blue-900/50 text-[11px] font-medium cursor-pointer"
            >
              {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copiedLink ? 'Copied!' : 'Copy link'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFailedLinkUrl(null)}
              aria-label="Dismiss notice"
              className="p-1 rounded-lg hover:bg-blue-100/60 dark:hover:bg-blue-900/40 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-xs font-semibold text-on-surface-variant tracking-wide uppercase mb-2 px-1">
          Release History
        </h2>
        <div className="divide-y divide-outline-variant/15">
          {releases.map((release) => (
            <HubUpdatePill
              key={release.version}
              release={release}
              isOpen={openVersion === release.version}
              onToggle={() =>
                setOpenVersion((prev) => (prev === release.version ? null : release.version))
              }
              onOpenUrl={handleOpenUrl}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
