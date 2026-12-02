import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { RefreshCw, FolderArchive, FolderOpen, AlertCircle, X, ArrowUpRight } from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { cn } from '@/lib/utils';
import { HubFileCard } from './HubFileCard';
import { FileSortId, HubFilesToolbar, ToolFilterId } from './HubFilesToolbar';
import { HubDeleteConfirmModal } from './HubDeleteConfirmModal';

interface HubFilesViewProps {
  onLaunchTool: (toolId: ToolId, filePath?: string) => void;
}

const TOOL_EMPTY_COPY: Record<
  Exclude<ToolFilterId, 'all'>,
  { title: string; cta: string }
> = {
  docs: { title: 'No documents saved yet', cta: 'Open Docs' },
  pdf: { title: 'No PDFs saved yet', cta: 'Open PDF Studio' },
  whiteboard: { title: 'No whiteboards saved yet', cta: 'Open Whiteboard' },
  photo: { title: 'No photos saved yet', cta: 'Open Photo Studio' },
};

export const HubFilesView: React.FC<HubFilesViewProps> = ({ onLaunchTool }) => {
  const [files, setFiles] = useState<RecentFileRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedToolFilter, setSelectedToolFilter] = useState<ToolFilterId>('all');
  const [sortBy, setSortBy] = useState<FileSortId>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isLoading, setIsLoading] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const spinTimerRef = useRef<number | null>(null);
  const [pendingDeleteFile, setPendingDeleteFile] = useState<RecentFileRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    if (!window.solsticeAPI?.getRecentFiles) return;
    setIsLoading(true);
    try {
      const records = await window.solsticeAPI.getRecentFiles();
      setFiles(records || []);
    } catch (err) {
      console.error('Failed to load recent files in Hub:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleRefreshClick = useCallback(() => {
    setIsSpinning(true);
    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => setIsSpinning(false), 500);
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    loadFiles();
    window.addEventListener('focus', loadFiles);
    return () => {
      window.removeEventListener('focus', loadFiles);
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, [loadFiles]);

  const handleOpen = (tool: ToolId, filePath: string) => {
    onLaunchTool(tool, filePath);
  };

  const handleReveal = (filePath: string) => {
    window.solsticeAPI?.revealInFolder?.(filePath);
  };

  const handleOpenWorkspaceFolder = () => {
    window.solsticeAPI?.openSolsticeFolder?.();
  };

  const handleRequestDelete = (filePath: string) => {
    const match = files.find((f) => f.filePath === filePath) || null;
    setPendingDeleteFile(match);
  };

  const handleConfirmDelete = async (file: RecentFileRecord) => {
    if (!window.solsticeAPI?.deleteFile) return;
    setIsDeleting(true);
    try {
      const res = await window.solsticeAPI.deleteFile(file.filePath);
      if (res.success) {
        setFiles((prev) => prev.filter((f) => f.filePath !== file.filePath));
        setPendingDeleteFile(null);
        setErrorMessage(null);
      } else {
        setErrorMessage(res.error || 'Failed to delete file.');
        setPendingDeleteFile(null);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete file.');
      setPendingDeleteFile(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const countsByTool = useMemo(() => {
    const counts: Record<ToolFilterId, number> = {
      all: files.length,
      docs: 0,
      pdf: 0,
      whiteboard: 0,
      photo: 0,
    };
    for (const file of files) {
      if (
        file.tool === 'docs' ||
        file.tool === 'pdf' ||
        file.tool === 'whiteboard' ||
        file.tool === 'photo'
      ) {
        counts[file.tool] += 1;
      }
    }
    return counts;
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = files.filter((f) => {
      const matchesTool = selectedToolFilter === 'all' || f.tool === selectedToolFilter;
      const matchesSearch =
        !q ||
        f.fileName.toLowerCase().includes(q) ||
        f.filePath.toLowerCase().includes(q);
      return matchesTool && matchesSearch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.fileName.localeCompare(b.fileName);
      if (sortBy === 'size') return (b.fileSize || 0) - (a.fileSize || 0);
      return (b.lastModified || 0) - (a.lastModified || 0);
    });
  }, [files, selectedToolFilter, searchQuery, sortBy]);

  const hasSearch = searchQuery.trim().length > 0;
  const isFilteredCategory = selectedToolFilter !== 'all';

  return (
    <div className="flex flex-col w-full px-8 pt-6 pb-12 max-w-5xl mx-auto">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
            Files &amp; Workspaces
          </h1>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-200/55 dark:bg-white/[0.06] border border-slate-900/[0.05] dark:border-white/[0.08]">
            {files.length} {files.length === 1 ? 'file' : 'files'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenWorkspaceFolder}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium rounded-xl bg-white dark:bg-[#191d29] text-on-surface-variant hover:text-on-surface border border-slate-900/[0.06] dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_6px_16px_-8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.28)] hover:border-slate-900/[0.12] active:scale-[0.97] transition-all cursor-pointer outline-none"
          >
            <FolderOpen className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            <span>Open Folder</span>
          </button>

          <button
            type="button"
            onClick={handleRefreshClick}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 text-xs font-medium rounded-xl bg-white dark:bg-[#191d29] text-on-surface-variant hover:text-on-surface border border-slate-900/[0.06] dark:border-white/[0.09] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_6px_16px_-8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.28)] hover:border-slate-900/[0.12] active:scale-[0.97] transition-all cursor-pointer outline-none"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-slate-400 dark:text-slate-500', (isLoading || isSpinning) && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      <HubFilesToolbar
        selectedToolFilter={selectedToolFilter}
        onSelectToolFilter={setSelectedToolFilter}
        countsByTool={countsByTool}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {errorMessage && (
        <div className="mb-5 px-4 py-2.5 rounded-xl bg-rose-50/75 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-700/90 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="truncate">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="p-0.5 rounded-md hover:bg-rose-100/70 dark:hover:bg-rose-900/40 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {filteredFiles.length > 0 ? (
        <div
          key={viewMode}
          className={
            viewMode === 'list'
              ? 'rounded-2xl bg-white dark:bg-[#191d29] border border-slate-900/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_22px_-8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.34)] divide-y divide-slate-900/[0.045] dark:divide-white/[0.07] animate-in fade-in duration-150'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-in fade-in duration-150'
          }
        >
          {filteredFiles.map((file) => (
            <HubFileCard
              key={file.filePath}
              file={file}
              viewMode={viewMode}
              onOpen={handleOpen}
              onReveal={handleReveal}
              onDelete={handleRequestDelete}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 px-6 text-center rounded-2xl bg-white dark:bg-[#191d29] border border-slate-900/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_22px_-8px_rgba(15,23,42,0.06)]">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-b from-slate-50 to-slate-100/90 dark:from-white/[0.08] dark:to-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.1] text-slate-500 flex items-center justify-center mb-3.5">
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
                onClick={() => {
                  setSearchQuery('');
                  setSelectedToolFilter('all');
                }}
                className="h-9 px-3.5 rounded-xl text-xs font-medium bg-slate-100/85 dark:bg-white/[0.07] hover:bg-slate-200/70 text-on-surface-variant hover:text-on-surface transition-all cursor-pointer"
              >
                Show all files
              </button>
            )}
            {!hasSearch && isFilteredCategory && (
              <button
                type="button"
                onClick={() => onLaunchTool(selectedToolFilter)}
                className="h-9 inline-flex items-center gap-1.5 px-4 rounded-xl text-xs font-medium bg-white dark:bg-[#1e2331] text-on-surface border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_1px_3px_rgba(15,23,42,0.06)] hover:border-slate-900/[0.14] active:scale-[0.98] transition-all cursor-pointer"
              >
                <span>{TOOL_EMPTY_COPY[selectedToolFilter].cta}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            )}
          </div>
        </div>
      )}

      <HubDeleteConfirmModal
        file={pendingDeleteFile}
        isDeleting={isDeleting}
        onClose={() => setPendingDeleteFile(null)}
        onConfirmDelete={handleConfirmDelete}
      />
    </div>
  );
};
