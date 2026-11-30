import React, { useState, useEffect, useCallback } from 'react';
import { Copy, Check, X } from 'lucide-react';
import {
  ReleaseNote,
  CURRENT_APP_VERSION,
  checkForUpdates,
  getCachedOrInitialReleases,
  markUpdateAsSeen,
  compareVersions,
} from '@/lib/hub/updatesService';
import { HubUpdatesHero } from './HubUpdatesHero';
import { HubUpdatePill } from './HubUpdatePill';

interface HubUpdatesViewProps {
  onUpdateSeen?: () => void;
}

export const HubUpdatesView: React.FC<HubUpdatesViewProps> = ({ onUpdateSeen }) => {
  const [releases, setReleases] = useState<ReleaseNote[]>(() => getCachedOrInitialReleases());
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [lastCheckedTime, setLastCheckedTime] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [failedLinkUrl, setFailedLinkUrl] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Single-expand accordion state
  const [openVersion, setOpenVersion] = useState<string | null>(() => {
    const initial = getCachedOrInitialReleases();
    return initial[0]?.version || CURRENT_APP_VERSION;
  });

  const latestRelease = releases[0] || null;
  const hasUpdate = Boolean(latestRelease && compareVersions(latestRelease.version, CURRENT_APP_VERSION) > 0);

  useEffect(() => {
    if (latestRelease) {
      markUpdateAsSeen(latestRelease.version);
      onUpdateSeen?.();
    }
  }, [latestRelease, onUpdateSeen]);

  const loadReleases = useCallback(async () => {
    setIsChecking(true);
    try {
      const result = await checkForUpdates();
      setReleases(result.releases);
      setCheckError(result.error || null);
      if (result.releases.length > 0) {
        setOpenVersion((prev) =>
          prev && result.releases.some((r) => r.version === prev) ? prev : result.releases[0].version
        );
      }
      if (!result.error) {
        setLastCheckedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      }
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    loadReleases();
  }, [loadReleases]);

  const handleTogglePill = (version: string) => {
    setOpenVersion((prev) => (prev === version ? null : version));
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
    <div className="w-full">
      <div className="px-margin py-space-xl max-w-4xl mx-auto w-full">
        {/* Header — Consistent typography with Hub views */}
        <header className="mb-6">
          <h1 className="text-2xl font-semibold text-on-surface tracking-tight">
            Updates
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Release history and changelog.
          </p>
        </header>

        {/* Status & Check Bar */}
        <HubUpdatesHero
          latestRelease={latestRelease}
          hasUpdate={hasUpdate}
          isChecking={isChecking}
          lastCheckedTime={lastCheckedTime}
          checkError={checkError}
          onCheckForUpdates={loadReleases}
          onOpenReleaseUrl={handleOpenUrl}
        />

        {failedLinkUrl && (
          <div className="mb-5 px-4 py-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/50 text-xs text-blue-900 dark:text-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium">Could not open your browser automatically.</p>
              <p className="text-[11px] opacity-80 truncate font-mono mt-0.5">{failedLinkUrl}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyFallbackUrl}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-blue-200/80 dark:border-blue-700/60 text-blue-700 dark:text-blue-200 hover:bg-blue-100/60 dark:hover:bg-blue-900/50 text-[11px] font-medium cursor-pointer"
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

        {/* Releases List */}
        <div className="space-y-2">
          {releases.map((release) => (
            <HubUpdatePill
              key={release.version}
              release={release}
              isOpen={openVersion === release.version}
              onToggle={() => handleTogglePill(release.version)}
              onOpenUrl={handleOpenUrl}
            />
          ))}
        </div>

        <div className="pb-16" />
      </div>
    </div>
  );
};
