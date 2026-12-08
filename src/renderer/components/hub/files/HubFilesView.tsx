import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { RefreshCw, FolderOpen, AlertCircle, X } from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { cn } from '@/lib/utils';
import { FileSortId, HubFilesToolbar, ToolFilterId } from './HubFilesToolbar';
import { HubDeleteConfirmModal } from './HubDeleteConfirmModal';
import { HubWorkspaceFolders } from './HubWorkspaceFolders';
import { HubFilesEmptyState } from './HubFilesEmptyState';
import { HubFilesCollection } from './HubFilesCollection';

interface HubFilesViewProps {
  onLaunchTool: (toolId: ToolId, filePath?: string) => void;
}

const VISIBLE_BATCH = 24;

export const HubFilesView: React.FC<HubFilesViewProps> = ({ onLaunchTool }) => {
  const [files, setFiles] = useState<RecentFileRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedToolFilter, setSelectedToolFilter] = useState<ToolFilterId>('all');
  const [sortBy, setSortBy] = useState<FileSortId>('recent');
  const [visibleCount, setVisibleCount] = useState(VISIBLE_BATCH);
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

  useEffect(() => {
    setVisibleCount(VISIBLE_BATCH);
  }, [selectedToolFilter, searchQuery, sortBy]);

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

  const softButtonCls =
    'h-9 inline-flex items-center gap-2 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-surface-container text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.26),inset_0_1px_0_rgba(255,255,255,0.04)] border border-outline-variant/25 dark:border-white/[0.06] hover:bg-white dark:hover:bg-[#2b2f3a] active:scale-[0.98] transition-all cursor-pointer';

  const visibleFiles = filteredFiles.slice(0, visibleCount);
  const remainingCount = filteredFiles.length - visibleFiles.length;
  const hasSearch = searchQuery.trim().length > 0;

  return (
    <div className="flex flex-col w-full px-8 pt-6 pb-12 max-w-5xl mx-auto">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
          Files &amp; Workspaces
        </h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenWorkspaceFolder}
            className={softButtonCls}
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Open Folder</span>
          </button>

          <button
            type="button"
            onClick={handleRefreshClick}
            className={softButtonCls}
          >
            <RefreshCw className={cn('h-3.5 w-3.5 shrink-0', (isLoading || isSpinning) && 'animate-spin')} />
            <span>Refresh</span>
          </button>
        </div>
      </header>

      {!hasSearch && (
        <HubWorkspaceFolders
          files={files}
          selectedFilter={selectedToolFilter}
          onOpenFile={handleOpen}
          onLaunchTool={(tool) => onLaunchTool(tool)}
          onFilterTool={setSelectedToolFilter}
          onOpenFolder={handleOpenWorkspaceFolder}
        />
      )}

      <HubFilesToolbar
        selectedToolFilter={selectedToolFilter}
        onSelectToolFilter={setSelectedToolFilter}
        filteredCount={filteredFiles.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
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

      {visibleFiles.length > 0 ? (
        <>
          <HubFilesCollection
            files={visibleFiles}
            sortBy={sortBy}
            onOpen={handleOpen}
            onReveal={handleReveal}
            onDelete={handleRequestDelete}
          />

          {remainingCount > 0 && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + VISIBLE_BATCH)}
                className={cn(softButtonCls, 'px-5')}
              >
                Show more ({remainingCount} remaining)
              </button>
            </div>
          )}
        </>
      ) : (
        <HubFilesEmptyState
          hasSearch={hasSearch}
          selectedToolFilter={selectedToolFilter}
          onResetFilters={() => {
            setSearchQuery('');
            setSelectedToolFilter('all');
          }}
          onLaunchTool={(tool) => onLaunchTool(tool)}
        />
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
