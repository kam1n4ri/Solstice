import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Check, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToolFilterId = 'all' | 'docs' | 'pdf' | 'whiteboard' | 'photo';
export type FileSortId = 'recent' | 'name' | 'size';

interface HubFilesToolbarProps {
  selectedToolFilter: ToolFilterId;
  onSelectToolFilter: (filter: ToolFilterId) => void;
  filteredCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortBy: FileSortId;
  onSortChange: (sort: FileSortId) => void;
}

const TOOL_LABELS: Record<ToolFilterId, string> = {
  all: 'All Files',
  docs: 'Documents',
  pdf: 'PDFs',
  whiteboard: 'Whiteboards',
  photo: 'Photos',
};

const SORT_OPTIONS: Array<{ id: FileSortId; label: string }> = [
  { id: 'recent', label: 'Newest' },
  { id: 'name', label: 'Name' },
  { id: 'size', label: 'Largest' },
];

const TOOLBAR_PILL_CLS =
  'h-9 inline-flex items-center gap-2 px-3 rounded-xl bg-surface-container-lowest dark:bg-surface-container text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.26),inset_0_1px_0_rgba(255,255,255,0.04)] border border-outline-variant/25 dark:border-white/[0.06] hover:bg-white dark:hover:bg-[#2b2f3a] active:scale-[0.98] transition-all cursor-pointer';

/** Section header + search and sort menu for the files library below Workspaces. */
export const HubFilesToolbar: React.FC<HubFilesToolbarProps> = ({
  selectedToolFilter,
  onSelectToolFilter,
  filteredCount,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
}) => {
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sortOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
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

  const activeFilterLabel = TOOL_LABELS[selectedToolFilter] || 'All Files';
  const activeSortLabel = SORT_OPTIONS.find((s) => s.id === sortBy)?.label || 'Newest';

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5 pt-4 border-t border-slate-900/[0.06] dark:border-white/[0.08]">
      <div className="flex items-center gap-2.5">
        <h2 className="text-xs font-semibold text-on-surface">
          {activeFilterLabel}
        </h2>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          {filteredCount}
        </span>
        {selectedToolFilter !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectToolFilter('all')}
            className="h-7 inline-flex items-center gap-1 px-2.5 rounded-lg bg-surface-container-lowest dark:bg-surface-container text-[11px] font-medium text-on-surface shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.32)] border border-outline-variant/25 dark:border-white/[0.09] active:scale-[0.98] transition-all cursor-pointer"
          >
            <X className="h-3 w-3" />
            <span>Show all</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
        <div className="group/fsearch relative flex-1 sm:w-56 flex items-center rounded-xl bg-surface-container-lowest dark:bg-surface-container shadow-[0_1px_3px_rgba(15,23,42,0.05)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.05)] border border-outline-variant/25 dark:border-white/[0.09] focus-within:ring-2 focus-within:ring-slate-900/[0.05] dark:focus-within:ring-white/[0.08] transition-all overflow-hidden">
          <Search className="h-3.5 w-3.5 ml-3 text-slate-400 group-focus-within/fsearch:text-on-surface transition-colors pointer-events-none shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search all files..."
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

        {/* Sort menu */}
        <div ref={sortRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setSortOpen((o) => !o)}
            aria-expanded={sortOpen}
            className={TOOLBAR_PILL_CLS}
          >
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0" />
            <span>{activeSortLabel}</span>
          </button>

          {sortOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-1.5 w-40 p-1.5 rounded-2xl bg-white/95 dark:bg-[#242730]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_18px_40px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.46)] z-40 animate-in fade-in zoom-in-95 duration-100"
            >
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSortChange(opt.id);
                    setSortOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer',
                    sortBy === opt.id
                      ? 'bg-slate-100/90 dark:bg-white/[0.09] text-on-surface font-medium'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/60 dark:hover:bg-white/[0.05]'
                  )}
                >
                  <span>{opt.label}</span>
                  {sortBy === opt.id && <Check className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
