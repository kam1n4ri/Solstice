import { useState, useEffect, useCallback, useRef } from 'react';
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
import { UpdateInstallState } from './HubUpdateStatusBar';
import { HubToastMessage } from '../HubToast';

/** Manages update polling, in-app installer state, release history, and link fallbacks. */
export function useHubUpdates(onUpdateSeen?: () => void) {
  const [releases, setReleases] = useState<ReleaseNote[]>(() => getCachedOrInitialReleases());
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckedTime, setLastCheckedTime] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [failedLinkUrl, setFailedLinkUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<HubToastMessage | null>(null);

  const [inAppUpdate, setInAppUpdate] = useState<Update | null>(null);
  const [inAppVersion, setInAppVersion] = useState<string | undefined>(undefined);
  const [installState, setInstallState] = useState<UpdateInstallState>('idle');
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);

  const activeUpdateRef = useRef<Update | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const latestRelease = releases[0] || null;
  const hasUpdate = Boolean(
    latestRelease && compareVersions(latestRelease.version, CURRENT_APP_VERSION) > 0
  );

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  useEffect(() => {
    return () => {
      activeUpdateRef.current?.close().catch(() => {});
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (latestRelease) {
      markUpdateAsSeen(latestRelease.version);
      onUpdateSeen?.();
    }
  }, [latestRelease, onUpdateSeen]);

  const loadReleases = useCallback(
    async (manual = false) => {
      setIsChecking(true);
      setInstallError(null);
      const startedAt = Date.now();
      try {
        const [notesResult, nativeCheck] = await Promise.all([
          checkForUpdates(),
          checkInAppUpdate(),
        ]);

        if (manual) {
          const elapsed = Date.now() - startedAt;
          if (elapsed < 550) {
            await new Promise((resolve) => setTimeout(resolve, 550 - elapsed));
          }
        }

        setReleases(notesResult.releases);
        setCheckError(notesResult.error || null);

        if (activeUpdateRef.current && activeUpdateRef.current !== nativeCheck.update) {
          activeUpdateRef.current.close().catch(() => {});
        }
        activeUpdateRef.current = nativeCheck.update;
        setInAppUpdate(nativeCheck.update);
        setInAppVersion(nativeCheck.version);

        if (!notesResult.error) {
          setLastCheckedTime(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          );
        }

        if (manual) {
          const top = notesResult.releases[0];
          const updateAvailable = Boolean(
            nativeCheck.update ||
              (top && compareVersions(top.version, CURRENT_APP_VERSION) > 0)
          );
          if (notesResult.error) {
            showToast(`Could not reach GitHub (${notesResult.error}).`, 'error');
          } else if (updateAvailable) {
            showToast(
              `Update ${nativeCheck.version || top?.version} is ready to install.`,
              'success'
            );
          } else {
            showToast(`You're up to date on ${CURRENT_APP_VERSION}.`, 'success');
          }
        }
      } finally {
        setIsChecking(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadReleases(false);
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

  return {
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
    dismissFailedLink: () => setFailedLinkUrl(null),
    loadReleases,
    handleInstallInApp,
    handleRestartApp,
    handleOpenUrl,
    handleCopyFallbackUrl,
  };
}
