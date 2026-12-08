import React, { useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { CURRENT_APP_VERSION, ReleaseNote, compareVersions } from '@/lib/hub/updatesService';
import { cn } from '@/lib/utils';
import {
  CategorizedGroup,
  ChangeCategoryKey,
  classifyHighlights,
  renderInlineReleaseText,
} from './releaseTimelineUtils';

const GROUP_BADGE_CLS: Record<ChangeCategoryKey, string> = {
  new: 'bg-blue-500/[0.08] dark:bg-blue-400/[0.14] text-blue-600/90 dark:text-blue-300',
  updates: 'bg-slate-900/[0.045] dark:bg-white/[0.08] text-slate-600 dark:text-slate-300',
  fixes: 'bg-rose-500/[0.08] dark:bg-rose-400/[0.14] text-rose-600/90 dark:text-rose-300',
};

interface ChangeGroupAccordionProps {
  group: CategorizedGroup;
  defaultOpen: boolean;
}

const ChangeGroupAccordion: React.FC<ChangeGroupAccordionProps> = ({ group, defaultOpen }) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-t border-slate-900/[0.06] dark:border-white/[0.07] last:border-b">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between py-3 text-left cursor-pointer group"
      >
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex h-6 items-center px-2.5 rounded-lg text-[11px] font-medium',
              GROUP_BADGE_CLS[group.key]
            )}
          >
            {group.label}
          </span>
          <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
            {group.items.length}
          </span>
        </div>

        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-slate-400 group-hover:text-on-surface transition-transform duration-200',
            open && 'rotate-180 text-on-surface'
          )}
        />
      </button>

      <div
        className={cn(
          'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        )}
      >
        <div className="overflow-hidden">
          <ul className="space-y-2 pb-4 pt-0.5">
            {group.items.map((point, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[12.5px] text-on-surface-variant leading-relaxed"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400/65 dark:bg-slate-500/80 shrink-0 mt-2" />
                <span>{renderInlineReleaseText(point)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

interface HubUpdateTimelineProps {
  releases: ReleaseNote[];
  onOpenUrl: (url: string) => void;
}

/** Open, borderless vertical timeline changelog aligned with Hub's calm surface & hairline rhythm. */
export const HubUpdateTimeline: React.FC<HubUpdateTimelineProps> = ({ releases, onOpenUrl }) => {
  return (
    <ol className="w-full">
      {releases.map((release, index) => {
        const diff = compareVersions(release.version, CURRENT_APP_VERSION);
        const isCurrent = diff === 0;
        const isNewer = diff > 0;
        const groups = classifyHighlights(release.highlights || []);
        const isFirst = index === 0;
        const isLast = index === releases.length - 1;

        return (
          <li key={release.version} className="relative flex gap-5 sm:gap-6">
            {/* Left Sticky Version & Date Rail */}
            <div className="hidden md:flex w-28 shrink-0 flex-col items-end text-right">
              <div className="sticky top-6 flex flex-col items-end gap-1.5 pt-0.5">
                <span
                  className={cn(
                    'inline-flex items-center px-2.5 py-0.5 rounded-lg font-mono text-[11px] font-semibold whitespace-nowrap',
                    isCurrent || isNewer
                      ? 'bg-blue-500/[0.08] dark:bg-blue-400/[0.14] text-blue-600/90 dark:text-blue-300'
                      : 'bg-slate-900/[0.045] dark:bg-white/[0.07] text-slate-600 dark:text-slate-300'
                  )}
                >
                  {release.version}
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  {release.releaseDate}
                </span>
              </div>
            </div>

            {/* Continuous Vertical Hairline Rail & Node */}
            <div className="hidden md:flex flex-col items-center shrink-0 w-4" aria-hidden="true">
              <span
                className={cn(
                  'w-px h-2 shrink-0',
                  isFirst ? 'bg-transparent' : 'bg-slate-900/[0.08] dark:bg-white/[0.08]'
                )}
              />
              <span
                className={cn(
                  'h-3.5 w-3.5 rounded-full flex items-center justify-center shrink-0',
                  isCurrent || isNewer
                    ? 'bg-blue-100/90 dark:bg-blue-900/50'
                    : 'bg-slate-200/85 dark:bg-white/[0.08]'
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isCurrent || isNewer
                      ? 'bg-blue-500/80 dark:bg-blue-400'
                      : 'bg-slate-400 dark:bg-slate-500'
                  )}
                />
              </span>
              {!isLast && (
                <span className="w-px flex-1 bg-slate-900/[0.08] dark:bg-white/[0.08]" />
              )}
            </div>

            {/* Right Open Editorial Release Content */}
            <article className={cn('flex-1 min-w-0 space-y-3.5', !isLast ? 'pb-11' : 'pb-2')}>
              <div className="flex items-center gap-2 md:hidden">
                <span className="inline-flex items-center px-2 py-0.5 rounded-lg font-mono text-[11px] font-semibold bg-slate-900/[0.045] dark:bg-white/[0.08] text-on-surface">
                  {release.version}
                </span>
                <span className="text-xs text-slate-400">{release.releaseDate}</span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[17px] font-semibold text-on-surface tracking-[-0.015em] leading-snug">
                    {release.title}
                  </h3>
                  {isCurrent && (
                    <span className="hidden sm:inline-flex text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2.5 py-0.5 rounded-full bg-slate-900/[0.045] dark:bg-white/[0.07] shrink-0">
                      Installed
                    </span>
                  )}
                </div>

                <p className="text-[13px] text-on-surface-variant leading-relaxed">
                  {renderInlineReleaseText(release.summary)}
                </p>
              </div>

              {groups.length > 0 && (
                <div className="pt-0.5">
                  {groups.map((group, gIdx) => (
                    <ChangeGroupAccordion
                      key={group.key}
                      group={group}
                      defaultOpen={isFirst && gIdx === 0}
                    />
                  ))}
                </div>
              )}

              {release.htmlUrl && (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenUrl(release.htmlUrl!)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-400 hover:text-on-surface transition-colors cursor-pointer"
                  >
                    <span>View release notes</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </article>
          </li>
        );
      })}
    </ol>
  );
};
