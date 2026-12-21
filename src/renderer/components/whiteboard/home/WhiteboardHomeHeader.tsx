import React from 'react';
import { Search, X } from 'lucide-react';
import { WhiteboardHomeTab } from './WhiteboardHomeSidebar';

interface WhiteboardHomeHeaderProps {
  activeTab: WhiteboardHomeTab;
  searchInputRef?: React.RefObject<HTMLInputElement>;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

/** Header for Whiteboard Home & Templates views matching Hub, PDF & Docs' title + search rhythm. */
export const WhiteboardHomeHeader: React.FC<WhiteboardHomeHeaderProps> = ({
  activeTab,
  searchInputRef,
  searchQuery,
  onSearchChange,
}) => {
  return (
    <header className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none font-sans shrink-0">
      <div>
        <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
          {activeTab === 'home' ? 'Home' : 'Templates'}
        </h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          {activeTab === 'home'
            ? 'Start sketching, open a local board, or jump back into recent canvases.'
            : 'Ready-made diagrams and layouts saved privately on your device.'}
        </p>
      </div>

      <div className="solstice-glass-elevated group/search w-full sm:w-80 lg:w-96 relative flex items-center h-10 rounded-xl bg-surface-container-lowest dark:bg-[#252529] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.05)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)] focus-within:ring-2 focus-within:ring-slate-900/[0.05] dark:focus-within:ring-white/[0.12] transition-all overflow-hidden">
        <Search className="ml-3.5 text-slate-400 dark:text-slate-500 group-focus-within/search:text-on-surface transition-colors pointer-events-none h-3.5 w-3.5 shrink-0" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={
            activeTab === 'templates'
              ? 'Filter templates...'
              : 'Search boards or templates...'
          }
          className="flex-1 h-full px-3 bg-transparent text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="mr-2.5 p-1 rounded-lg text-outline hover:text-on-surface transition-colors cursor-pointer outline-none"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="pointer-events-none mr-3 px-2 py-0.5 rounded-md text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-900/[0.045] dark:bg-white/[0.07]">
            /
          </kbd>
        )}
      </div>
    </header>
  );
};
