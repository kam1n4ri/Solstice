import React, { useState } from 'react';
import { SearchX, ChevronDown } from 'lucide-react';
import { RecentFileRecord, ToolCategory, ToolDefinition, ToolId } from '@shared/types';
import { AppCard } from './AppCard';
import { HubQuickRecents } from './HubQuickRecents';
import { cn } from '@/lib/utils';

interface AppGridProps {
  tools: ToolDefinition[];
  activeTools: ToolId[];
  selectedCategory: ToolCategory;
  isSearching: boolean;
  onLaunchTool: (toolId: ToolId, filePath?: string) => Promise<void>;
  recentFiles?: RecentFileRecord[];
  onViewAllFiles?: () => void;
}

export const AppGrid: React.FC<AppGridProps> = ({
  tools,
  activeTools,
  selectedCategory,
  isSearching,
  onLaunchTool,
  recentFiles = [],
  onViewAllFiles,
}) => {
  const [showUpcoming, setShowUpcoming] = useState(false);

  const availableTools = tools.filter((t) => t.isAvailable);
  const upcomingTools = tools.filter((t) => !t.isAvailable);
  const showRecents = selectedCategory === 'all' && onViewAllFiles && (recentFiles.length > 0 || !isSearching);

  if (tools.length === 0 && (!isSearching || recentFiles.length === 0)) {
    return (
      <div className="h-56 flex flex-col items-center justify-center text-center p-8 bg-surface-container-low/50 rounded-2xl">
        <div className="h-11 w-11 rounded-full bg-surface-container flex items-center justify-center text-outline mb-3">
          <SearchX className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-on-surface">Nothing matched</h3>
        <p className="text-xs text-on-surface-variant mt-1 max-w-xs">
          Try a different keyword or switch categories in the sidebar.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {availableTools.length > 0 && (
        <section>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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

      {showRecents && (
        <HubQuickRecents
          files={recentFiles}
          onOpenFile={onLaunchTool}
          onViewAll={onViewAllFiles}
        />
      )}

      {upcomingTools.length > 0 && (
        <section className="pt-2">
          <button
            type="button"
            onClick={() => setShowUpcoming((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <span>Upcoming apps ({upcomingTools.length})</span>
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-150', showUpcoming && 'rotate-180')} />
          </button>

          {showUpcoming && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-3 animate-in fade-in slide-in-from-top-2 duration-150">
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
