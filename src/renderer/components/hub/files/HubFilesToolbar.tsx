import React from 'react';
import { LayoutGrid, List, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToolFilterId = 'all' | 'docs' | 'pdf' | 'whiteboard' | 'photo';

interface HubFilesToolbarProps {
  selectedToolFilter: ToolFilterId;
  onSelectToolFilter: (filter: ToolFilterId) => void;
  countsByTool: Record<ToolFilterId, number>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: 'grid' | 'list';
  onViewModeChange: (mode: 'grid' | 'list') => void;
}

const TOOL_FILTERS: Array<{ id: ToolFilterId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'docs', label: 'Docs' },
  { id: 'pdf', label: 'PDFs' },
  { id: 'whiteboard', label: 'Whiteboards' },
  { id: 'photo', label: 'Photos' },
];

/** Filter tabs, search input, and layout toggle for Files & Workspaces. */
export const HubFilesToolbar: React.FC<HubFilesToolbarProps> = ({
  selectedToolFilter,
  onSelectToolFilter,
  countsByTool,
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
}) => {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-container-low/80 border border-outline-variant/20 self-start">
        {TOOL_FILTERS.map((tab) => {
          const isActive = selectedToolFilter === tab.id;
          const count = countsByTool[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectToolFilter(tab.id)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer',
                isActive
                  ? 'bg-surface-container-lowest text-on-surface font-medium shadow-[0_1px_2px_rgba(15,23,42,0.05)] border border-outline-variant/20'
                  : 'text-on-surface-variant hover:text-on-surface border border-transparent'
              )}
            >
              <span>{tab.label}</span>
              {count > 0 && (
                <span className="text-[10px] text-outline font-mono">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1 sm:w-64">
          <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search files..."
            className="w-full h-9 pl-9 pr-8 text-xs rounded-xl bg-surface-container-low/70 border border-outline-variant/25 text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-outline-variant/60 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear file search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-outline hover:text-on-surface transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          className="inline-flex items-center p-1 rounded-xl bg-surface-container-low/80 border border-outline-variant/20 shrink-0"
          role="group"
          aria-label="File layout"
        >
          {(['grid', 'list'] as const).map((mode) => {
            const Icon = mode === 'grid' ? LayoutGrid : List;
            const label = mode === 'grid' ? 'Card view' : 'List view';
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onViewModeChange(mode)}
                title={label}
                aria-label={label}
                className={cn(
                  'p-1.5 rounded-lg transition-colors cursor-pointer',
                  viewMode === mode
                    ? 'bg-surface-container-lowest text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                    : 'text-outline hover:text-on-surface'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
