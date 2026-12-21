import React from 'react';
import { ArrowUpRight, FolderArchive } from 'lucide-react';
import { ToolId } from '@shared/types';
import { ToolFilterId } from './HubFilesToolbar';

interface HubFilesEmptyStateProps {
  hasSearch: boolean;
  selectedToolFilter: ToolFilterId;
  onResetFilters: () => void;
  onLaunchTool: (tool: ToolId) => void;
}

const TOOL_EMPTY_COPY: Record<
  Exclude<ToolFilterId, 'all'>,
  { title: string; cta: string }
> = {
  docs: { title: 'No documents saved yet', cta: 'Open Docs' },
  pdf: { title: 'No PDFs saved yet', cta: 'Open PDF Studio' },
  whiteboard: { title: 'No whiteboards saved yet', cta: 'Open Whiteboard' },
  photo: { title: 'No photo projects saved yet', cta: 'Open Photo Studio' },
};

export const HubFilesEmptyState: React.FC<HubFilesEmptyStateProps> = ({
  hasSearch,
  selectedToolFilter,
  onResetFilters,
  onLaunchTool,
}) => {
  const isFilteredCategory = selectedToolFilter !== 'all';

  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.055] dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_22px_-8px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)]">
      <div className="w-11 h-11 rounded-2xl bg-gradient-to-b from-slate-50 to-slate-100/90 dark:from-[#323238] dark:to-[#2b2b31] border border-slate-900/[0.06] dark:border-transparent text-slate-500 dark:text-[#a2a2ae] flex items-center justify-center mb-3.5">
        <FolderArchive className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-semibold text-on-surface">
        {hasSearch
          ? 'No matching files'
          : isFilteredCategory
            ? TOOL_EMPTY_COPY[selectedToolFilter].title
            : 'No saved files yet'}
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
        {hasSearch
          ? 'Try another search term or clear your filter to see all saved files.'
          : 'Create or open a file in any Solstice app and your working copy will appear here.'}
      </p>
      <div className="mt-5 flex items-center gap-2">
        {(hasSearch || isFilteredCategory) && (
          <button
            type="button"
            onClick={onResetFilters}
            className="h-9 px-3.5 rounded-xl text-xs font-medium bg-surface-container-lowest dark:bg-[#2f2f36] text-on-surface shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.26)] border border-outline-variant/25 dark:border-transparent hover:bg-white dark:hover:bg-[#383842] active:scale-[0.98] transition-all cursor-pointer"
          >
            Show all files
          </button>
        )}
        {!hasSearch && isFilteredCategory && (
          <button
            type="button"
            onClick={() => onLaunchTool(selectedToolFilter)}
            className="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl text-xs font-medium bg-surface-container-lowest dark:bg-[#2f2f36] text-on-surface shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.26)] border border-outline-variant/25 dark:border-transparent hover:bg-white dark:hover:bg-[#383842] active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>{TOOL_EMPTY_COPY[selectedToolFilter].cta}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
