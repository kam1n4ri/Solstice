import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpRight,
  Clapperboard,
  Clock,
  Download,
  FolderOpen,
  ImageDown,
  Play,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { ToolboxHistoryItem } from '@shared/types/toolbox';
import { cn } from '@/lib/utils';

type HistoryFilter = 'all' | 'file-converter' | 'video-downloader' | 'photo-downloader' | 'lecture-capture';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatWhen(ms: number): string {
  if (!ms) return '';
  const diffDays = Math.floor((Date.now() - ms) / 86_400_000);
  if (diffDays <= 0) {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diffDays === 1) return 'Yesterday';
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const ToolboxHistoryView: React.FC = () => {
  const [items, setItems] = useState<ToolboxHistoryItem[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [spinning, setSpinning] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const list = await window.solsticeAPI?.toolboxHistoryList?.();
      setItems(list || []);
    } catch {
      // Ignore load errors
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((it) => it.toolId === filter)),
    [items, filter]
  );

  const handleRefresh = () => {
    setSpinning(true);
    void loadHistory().finally(() => window.setTimeout(() => setSpinning(false), 350));
  };

  const handleOpenItem = (item: ToolboxHistoryItem) => {
    if (!item.exists) return;
    if (item.toolId === 'lecture-capture' || item.filePath.toLowerCase().endsWith('.pdf')) {
      void window.solsticeAPI?.openToolWindow?.('pdf', item.filePath);
    } else {
      void window.solsticeAPI?.toolboxOpenOutputFile?.(item.filePath);
    }
  };

  const handleRemove = async (id: string) => {
    const next = await window.solsticeAPI?.toolboxHistoryRemove?.(id);
    if (next) setItems(next);
  };

  const handleClearAll = async () => {
    await window.solsticeAPI?.toolboxHistoryClear?.();
    setItems([]);
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-8 pt-7 pb-12 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
              History
            </h1>
            <span className="text-xs text-slate-400 dark:text-slate-500">{items.length}</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Remembers where your Toolbox downloads and exports were saved — no extra copies are kept.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            aria-label="Refresh history"
            className="h-8 w-8 rounded-xl bg-white dark:bg-[#252529] dark:hover:bg-[#2e2e34] border border-slate-900/[0.06] dark:border-transparent text-slate-500 dark:text-slate-400 hover:text-on-surface inline-flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', spinning && 'animate-spin')} />
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="h-8 px-3 rounded-xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent hover:bg-slate-50 dark:hover:bg-[#2e2e34] text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear List</span>
            </button>
          )}
        </div>
      </header>

      {/* Filter strip */}
      <div className="inline-flex items-center bg-white dark:bg-[#252529] rounded-xl p-1 border border-slate-900/[0.06] dark:border-transparent">
        {[
          { id: 'all' as const, label: 'All' },
          { id: 'file-converter' as const, label: 'Converted' },
          { id: 'video-downloader' as const, label: 'Videos' },
          { id: 'photo-downloader' as const, label: 'Photos' },
          { id: 'lecture-capture' as const, label: 'Lecture PDFs' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer',
              filter === tab.id
                ? 'bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416]'
                : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-12 text-center space-y-2">
          <div className="h-10 w-10 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] text-slate-400 flex items-center justify-center mx-auto">
            <Clock className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-on-surface">Nothing in Toolbox history yet</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Videos you download or lecture PDFs you build will show up here for quick access.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isPdf = item.toolId === 'lecture-capture';
            const isPhoto = item.toolId === 'photo-downloader';
            const isConverted = item.toolId === 'file-converter';
            return (
              <div
                key={item.id}
                className={cn(
                  'rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] px-4 py-3 flex items-center gap-4',
                  !item.exists && 'opacity-60'
                )}
              >
                <div className="h-12 w-20 rounded-xl bg-[#edf8f4] dark:bg-[#1d2d26] overflow-hidden shrink-0 flex items-center justify-center">
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : isPdf ? (
                    <Clapperboard className="h-4.5 w-4.5 text-slate-600 dark:text-slate-300" />
                  ) : isPhoto ? (
                    <ImageDown className="h-4.5 w-4.5 text-slate-600 dark:text-slate-300" />
                  ) : isConverted ? (
                    <ArrowRightLeft className="h-4.5 w-4.5 text-slate-600 dark:text-slate-300" />
                  ) : (
                    <Download className="h-4.5 w-4.5 text-slate-600 dark:text-slate-300" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-on-surface truncate">{item.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {[
                      item.formatLabel,
                      formatBytes(item.fileSize) || null,
                      formatWhen(item.createdAt) || null,
                      !item.exists ? 'Moved or deleted' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {item.exists && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenItem(item)}
                        className="h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-xs font-medium text-on-surface inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {isPdf ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3 w-3 fill-current" />
                        )}
                        <span>Open</span>
                      </button>
                      <button
                        type="button"
                        title="Show in folder"
                        onClick={() => void window.solsticeAPI?.revealInFolder?.(item.filePath)}
                        className="h-8 w-8 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-slate-600 dark:text-slate-300 hover:text-on-surface inline-flex items-center justify-center cursor-pointer"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    title="Remove from history (keeps the file on disk)"
                    onClick={() => void handleRemove(item.id)}
                    className="h-8 w-8 rounded-xl hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] text-slate-400 hover:text-on-surface inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
