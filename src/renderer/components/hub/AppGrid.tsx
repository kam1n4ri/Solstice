import React, { useState } from 'react';
import { SearchX, ChevronDown } from 'lucide-react';
import { RecentFileRecord, ToolDefinition, ToolId } from '@shared/types';
import { AppCard } from './AppCard';
import { HubQuickRecents } from './HubQuickRecents';
import { cn } from '@/lib/utils';

interface AppGridProps {
  tools: ToolDefinition[];
  activeTools: ToolId[];
  isSearching: boolean;
  onLaunchTool: (toolId: ToolId, filePath?: string) => Promise<void>;
  recentFiles?: RecentFileRecord[];
  onViewAllFiles?: () => void;
}

export const AppGrid: React.FC<AppGridProps> = ({
  tools,
  activeTools,
  isSearching,
  onLaunchTool,
  recentFiles = [],
  onViewAllFiles,
}) => {
  const [showUpcoming, setShowUpcoming] = useState(false);

  const availableTools = tools.filter((t) => t.isAvailable);
  const upcomingTools = tools.filter((t) => !t.isAvailable);
  const showRecents = Boolean(onViewAllFiles) && (recentFiles.length > 0 || !isSearching);

  if (tools.length === 0 && (!isSearching || recentFiles.length === 0)) {
    return (
      <div className="h-52 flex flex-col items-center justify-center text-center p-8 rounded-2xl bg-white dark:bg-[#191d29] border border-slate-900/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_22px_-8px_rgba(15,23,42,0.06)]">
        <div className="h-10 w-10 rounded-full bg-gradient-to-b from-slate-50 to-slate-100/90 dark:from-white/[0.08] dark:to-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.1] flex items-center justify-center text-outline mb-3">
          <SearchX className="h-4 w-4" />
        </div>
        <h3 className="text-xs font-semibold text-on-surface">Nothing matched</h3>
        <p className="text-xs text-on-surface-variant mt-1 max-w-xs">
          Try a different keyword to search your apps or recent files.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      {availableTools.length > 0 && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {availableTools.map((tool) => (
            <AppCard
              key={tool.id}
              tool={tool}
              isOpen={activeTools.includes(tool.id)}
              onLaunch={onLaunchTool}
            />
          ))}
        </section>
      )}

      {showRecents && onViewAllFiles && (
        <HubQuickRecents
          files={recentFiles}
          onOpenFile={onLaunchTool}
          onViewAll={onViewAllFiles}
        />
      )}

      {upcomingTools.length > 0 && (
        <section className="pt-0.5">
          <button
            type="button"
            onClick={() => setShowUpcoming((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer outline-none px-1"
          >
            <span>Upcoming apps ({upcomingTools.length})</span>
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-150', showUpcoming && 'rotate-180')} />
          </button>

          {showUpcoming && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-in fade-in slide-in-from-top-2 duration-150">
              {upcomingTools.map((tool) => (
                <AppCard
                  key={tool.id}
                  tool={tool}
                  isOpen={false}
                  onLaunch={onLaunchTool}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
