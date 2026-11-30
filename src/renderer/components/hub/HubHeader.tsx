import React from 'react';
import { Search, X } from 'lucide-react';

interface HubHeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeCount: number;
  hideSearch?: boolean;
}

export const HubHeader: React.FC<HubHeaderProps> = ({
  searchQuery,
  onSearchChange,
  activeCount,
  hideSearch = false,
}) => {
  return (
    <header className="h-12 shrink-0 px-6 flex items-center justify-between gap-4">
      {!hideSearch ? (
        <div className="flex-1 max-w-md">
          <div className="relative flex items-center">
            <Search className="absolute left-3 text-outline pointer-events-none h-3.5 w-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search apps & tools..."
              className="w-full h-8 pl-9 pr-8 rounded-xl bg-surface-container-low text-on-surface placeholder:text-outline text-xs border border-outline-variant/25 focus:outline-none focus:bg-surface-container-lowest focus:border-outline-variant/60 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 p-0.5 rounded text-outline hover:text-on-surface transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div />
      )}

      {activeCount > 0 && (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40 shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          {activeCount} open
        </span>
      )}
    </header>
  );
};
