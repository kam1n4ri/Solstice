import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { RefreshCw, FolderArchive, AlertCircle, X } from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { cn } from '@/lib/utils';
import { HubFileCard } from './HubFileCard';
import { HubFilesToolbar, ToolFilterId } from './HubFilesToolbar';
import { HubDeleteConfirmModal } from './HubDeleteConfirmModal';

interface HubFilesViewProps {
  onLaunchTool: (toolId: ToolId, filePath?: string) => void;
}

export const HubFilesView: React.FC<HubFilesViewProps> = ({ onLaunchTool }) => {
  const [files, setFiles] = useState<RecentFileRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedToolFilter, setSelectedToolFilter] = useState<ToolFilterId>('all');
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
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    };
  }, [loadFiles]);

  const handleOpen = (tool: ToolId, filePath: string) => {
    onLaunchTool(tool, filePath);
  };

  const handleReveal = (filePath: string) => {
    if (window.solsticeAPI?.revealInFolder) {
      window.solsticeAPI.revealInFolder(filePath);
    }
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
      if (file.tool === 'docs' || file.tool === 'pdf' || file.tool === 'whiteboard' || file.tool === 'photo') {
        counts[file.tool] += 1;
      }
    }
    return counts;
  }, [files]);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return files.filter((f) => {
      const matchesTool = selectedToolFilter === 'all' || f.tool === selectedToolFilter;
      const matchesSearch =
        !q ||
        f.fileName.toLowerCase().includes(q) ||
        f.filePath.toLowerCase().includes(q);
      return matchesTool && matchesSearch;
    });
  }, [files, selectedToolFilter, searchQuery]);

  const hasActiveFilter = selectedToolFilter !== 'all' || searchQuery.trim().length > 0;

  return (
    <div className="flex flex-col w-full px-7 pt-4 pb-12 max-w-5xl mx-auto">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold text-on-surface tracking-tight">
            Files &amp; Workspaces
          </h1>
          <span className="text-xs text-outline">
            {files.length} {files.length === 1 ? 'file' : 'files'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleRefreshClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/25 active:scale-[0.97] transition-all cursor-pointer"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', (isLoading || isSpinning) && 'animate-spin')} />
          <span>Refresh</span>
        </button>
      </header>

      <HubFilesToolbar
        selectedToolFilter={selectedToolFilter}
        onSelectToolFilter={setSelectedToolFilter}
        countsByTool={countsByTool}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {errorMessage && (
        <div className="mb-5 px-4 py-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-700/90 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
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
              ? 'divide-y divide-outline-variant/15 rounded-2xl border border-outline-variant/25 bg-surface-container-lowest px-2 py-1 animate-in fade-in duration-150'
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
        <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl bg-surface-container-low/40 border border-outline-variant/20">
          <div className="w-11 h-11 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 text-on-surface-variant flex items-center justify-center mb-3">
            <FolderArchive className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-medium text-on-surface">
            {hasActiveFilter ? 'No matching files' : 'No saved files yet'}
          </h3>
          <p className="text-xs text-on-surface-variant mt-1 max-w-sm">
            {hasActiveFilter
              ? 'Try another search term or switch back to all files.'
              : 'Files you create or open in Docs, PDF, or Whiteboard will appear here.'}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedToolFilter('all');
              }}
              className="mt-4 px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface-container-lowest border border-outline-variant/30 text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
            >
              Show all files
            </button>
          )}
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
