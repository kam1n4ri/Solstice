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
  showStudiosGrid?: boolean;
  onLaunchTool: (toolId: ToolId, filePath?: string) => Promise<void>;
  recentFiles?: RecentFileRecord[];
  onViewAllFiles?: () => void;
}

export const AppGrid: React.FC<AppGridProps> = ({
  tools,
  activeTools,
  isSearching,
  showStudiosGrid = true,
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
      <div className="h-52 flex flex-col items-center justify-center text-center p-8 rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.055] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)]">
        <div className="h-10 w-10 rounded-full bg-slate-900/[0.045] dark:bg-[#313137] flex items-center justify-center text-outline mb-3">
          <SearchX className="h-4 w-4" />
        </div>
        <h3 className="text-xs font-semibold text-on-surface">Nothing matched</h3>
        <p className="text-xs text-on-surface-variant mt-1 max-w-xs">
          Try a different keyword to search your studios or recent files.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {showStudiosGrid && availableTools.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-xs font-semibold text-on-surface">Studios</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {availableTools.map((tool) => (
              <AppCard
                key={tool.id}
                tool={tool}
                isOpen={activeTools.includes(tool.id)}
                onLaunch={onLaunchTool}
              />
            ))}
          </div>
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
        <section className="pt-6 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => setShowUpcoming((prev) => !prev)}
            className="inline-flex items-center gap-2 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer outline-none"
          >
            <span>Upcoming studios</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10.5px] bg-slate-900/[0.045] dark:bg-[#2b2b31] text-slate-500 dark:text-[#9898a6]">
              {upcomingTools.length}
            </span>
            <ChevronDown
              className={cn('h-3.5 w-3.5 transition-transform duration-150', showUpcoming && 'rotate-180')}
            />
          </button>

          {showUpcoming && (
            <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 animate-in fade-in slide-in-from-top-2 duration-150">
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
