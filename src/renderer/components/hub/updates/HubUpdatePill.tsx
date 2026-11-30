import React from 'react';
import { ChevronDown, ArrowUpRight } from 'lucide-react';
import { CURRENT_APP_VERSION, ReleaseNote, compareVersions } from '@/lib/hub/updatesService';
import { cn } from '@/lib/utils';

interface HubUpdatePillProps {
  release: ReleaseNote;
  isOpen: boolean;
  onToggle: () => void;
  onOpenUrl: (url: string) => void;
}

export const HubUpdatePill: React.FC<HubUpdatePillProps> = ({
  release,
  isOpen,
  onToggle,
  onOpenUrl,
}) => {
  const versionDiff = compareVersions(release.version, CURRENT_APP_VERSION);
  const isInstalled = versionDiff === 0;
  const isNewer = versionDiff > 0;

  return (
    <article className="py-1">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3 py-3.5 rounded-xl hover:bg-surface-container-low/60 text-left cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0 pr-4">
          <span className="font-mono text-xs font-semibold text-on-surface w-14 shrink-0">
            {release.version}
          </span>

          <span className="text-xs font-medium text-on-surface truncate">
            {release.title}
          </span>

          {isInstalled ? (
            <span className="text-[10px] font-medium text-outline px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant/20 shrink-0">
              Current
            </span>
          ) : isNewer ? (
            <span className="text-[10px] font-medium text-blue-700/90 dark:text-blue-300 px-2 py-0.5 rounded-full bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/50 dark:border-blue-800/40 shrink-0">
              New
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-[11px] text-outline font-mono hidden sm:inline">
            {release.releaseDate}
          </span>
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 text-outline transition-transform duration-200 ease-out',
              isOpen && 'rotate-180 text-on-surface'
            )}
          />
        </div>
      </button>

      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden">
          <div className="pl-20 pr-4 pb-4 pt-1 space-y-3">
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {release.summary}
            </p>

            {release.highlights && release.highlights.length > 0 && (
              <ul className="space-y-1.5">
                {release.highlights.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-on-surface/90 leading-relaxed">
                    <span className="h-1 w-1 rounded-full bg-outline/60 shrink-0 mt-2" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            )}

            {release.htmlUrl && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onOpenUrl(release.htmlUrl!)}
                  className="inline-flex items-center gap-1 text-[11px] text-outline hover:text-on-surface transition-colors cursor-pointer"
                >
                  <span>View on GitHub</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
