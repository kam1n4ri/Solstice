import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Check, LayoutGrid, List, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToolFilterId = 'all' | 'docs' | 'pdf' | 'whiteboard' | 'photo';
export type FileSortId = 'recent' | 'name' | 'size';

interface HubFilesToolbarProps {
  selectedToolFilter: ToolFilterId;
  onSelectToolFilter: (filter: ToolFilterId) => void;
  countsByTool: Record<ToolFilterId, number>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: FileSortId;
  onSortChange: (sort: FileSortId) => void;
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

const SORT_OPTIONS: Array<{ id: FileSortId; label: string }> = [
  { id: 'recent', label: 'Newest' },
  { id: 'name', label: 'Name' },
  { id: 'size', label: 'Largest' },
];

/** Filter tabs, spotlight search, sort menu, and layout toggle for Files & Workspaces. */
export const HubFilesToolbar: React.FC<HubFilesToolbarProps> = ({
  selectedToolFilter,
  onSelectToolFilter,
  countsByTool,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
}) => {
  const [sortOpen, setSortOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sortOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSortOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sortOpen]);

  const activeSortLabel = SORT_OPTIONS.find((s) => s.id === sortBy)?.label || 'Newest';

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-7">
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/55 dark:bg-white/[0.05] border border-slate-900/[0.05] dark:border-white/[0.07] self-start overflow-x-auto max-w-full">
        {TOOL_FILTERS.map((tab) => {
          const isActive = selectedToolFilter === tab.id;
          const count = countsByTool[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectToolFilter(tab.id)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all duration-150 cursor-pointer shrink-0 active:scale-[0.98] outline-none',
                isActive
                  ? 'bg-white dark:bg-[#1e2331] text-on-surface font-medium shadow-[0_1px_3px_rgba(15,23,42,0.07),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_3px_10px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.06)] border border-slate-900/[0.05] dark:border-white/[0.1]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-on-surface border border-transparent'
              )}
            >
              <span>{tab.label}</span>
              {count > 0 && (
                <span
                  className={cn(
                    'px-1.5 py-0.2 rounded-full text-[10px] font-mono leading-tight',
                    isActive
                      ? 'bg-slate-100 dark:bg-white/[0.09] text-slate-600 dark:text-slate-300'
                      : 'text-slate-400 dark:text-slate-500'
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
        <div className="group/fsearch relative flex-1 sm:w-60 flex items-center rounded-xl bg-white dark:bg-[#191d29] border border-slate-900/[0.06] dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_6px_16px_-8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.28)] hover:border-slate-900/[0.11] dark:hover:border-white/[0.15] focus-within:border-slate-900/[0.14] dark:focus-within:border-white/[0.2] focus-within:ring-4 focus-within:ring-slate-900/[0.03] dark:focus-within:ring-white/[0.05] transition-all overflow-hidden">
          <Search className="h-3.5 w-3.5 ml-3 text-slate-400 dark:text-slate-500 group-focus-within/fsearch:text-on-surface transition-colors pointer-events-none shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter by file name..."
            className="w-full h-9 px-2.5 text-xs bg-transparent text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear file search"
              className="mr-2 p-1 rounded-md text-slate-400 hover:text-on-surface transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div ref={sortMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setSortOpen((prev) => !prev)}
            aria-expanded={sortOpen}
            className={cn(
              'h-9 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium bg-white dark:bg-[#191d29] text-on-surface-variant hover:text-on-surface border border-slate-900/[0.06] dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_6px_16px_-8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.28)] hover:border-slate-900/[0.12] active:scale-[0.97] transition-all cursor-pointer outline-none',
              sortOpen && 'border-slate-900/[0.15] text-on-surface'
            )}
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            <span>{activeSortLabel}</span>
          </button>

          {sortOpen && (
            <div className="absolute right-0 mt-1.5 w-36 p-1 rounded-xl bg-white dark:bg-[#1b202d] border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_12px_30px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] z-30 animate-in fade-in zoom-in-95 duration-100">
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSortChange(opt.id);
                    setSortOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer',
                    sortBy === opt.id
                      ? 'bg-slate-100/90 dark:bg-white/[0.09] text-on-surface font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.05]'
                  )}
                >
                  <span>{opt.label}</span>
                  {sortBy === opt.id && <Check className="h-3 w-3 text-slate-600 dark:text-slate-300" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          className="inline-flex items-center p-1 rounded-xl bg-slate-200/55 dark:bg-white/[0.05] border border-slate-900/[0.05] dark:border-white/[0.07] shrink-0"
          role="group"
          aria-label="File layout"
        >
          {(['grid', 'list'] as const).map((mode) => {
            const Icon = mode === 'grid' ? LayoutGrid : List;
            const label = mode === 'grid' ? 'Card view' : 'List view';
            const isSelected = viewMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onViewModeChange(mode)}
                title={label}
                aria-label={label}
                className={cn(
                  'p-1.5 rounded-lg transition-all cursor-pointer active:scale-[0.96]',
                  isSelected
                    ? 'bg-white dark:bg-[#1e2331] text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)]'
                    : 'text-slate-400 dark:text-slate-500 hover:text-on-surface'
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
