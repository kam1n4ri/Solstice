import React, { useMemo } from 'react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { HubFileCard } from './HubFileCard';
import { FileSortId } from './HubFilesToolbar';

interface HubFilesCollectionProps {
  files: RecentFileRecord[];
  sortBy: FileSortId;
  onOpen: (tool: ToolId, filePath: string) => void;
  onReveal: (filePath: string) => void;
  onDelete: (filePath: string) => void;
}

function getDayBucket(timestamp: number): 'Today' | 'Yesterday' | 'Earlier' {
  if (!timestamp) return 'Earlier';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (timestamp >= startOfToday) return 'Today';
  if (timestamp >= startOfToday - 86_400_000) return 'Yesterday';
  return 'Earlier';
}

export const HubFilesCollection: React.FC<HubFilesCollectionProps> = ({
  files,
  sortBy,
  onOpen,
  onReveal,
  onDelete,
}) => {
  const dayGroups = useMemo(() => {
    if (sortBy !== 'recent') return null;
    const buckets: Record<'Today' | 'Yesterday' | 'Earlier', RecentFileRecord[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const file of files) {
      buckets[getDayBucket(file.lastModified)].push(file);
    }
    return (['Today', 'Yesterday', 'Earlier'] as const)
      .filter((label) => buckets[label].length > 0)
      .map((label) => ({ label, items: buckets[label] }));
  }, [files, sortBy]);

  if (dayGroups) {
    return (
      <div className="space-y-6 animate-in fade-in duration-150">
        {dayGroups.map((group) => {
          const useBento = group.items.length >= 3;
          return (
            <section key={group.label}>
              <h3 className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-2.5 px-0.5">
                {group.label}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {group.items.map((file, idx) => {
                  const isHero = useBento && idx === 0;
                  const isRightStack = useBento && (idx === 1 || idx === 2);
                  return (
                    <HubFileCard
                      key={file.filePath}
                      file={file}
                      isHero={isHero}
                      className={
                        isHero
                          ? 'md:col-span-2 md:row-span-2 h-[380px]'
                          : isRightStack
                            ? 'h-[182px]'
                            : 'h-[216px]'
                      }
                      onOpen={onOpen}
                      onReveal={onReveal}
                      onDelete={onDelete}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-in fade-in duration-150">
      {files.map((file) => (
        <HubFileCard
          key={file.filePath}
          file={file}
          className="h-[216px]"
          onOpen={onOpen}
          onReveal={onReveal}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
};
