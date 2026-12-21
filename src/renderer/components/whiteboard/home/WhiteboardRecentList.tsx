import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ArrowUpRight,
  LayoutGrid,
  List as ListIcon,
  Loader2,
  PenTool,
  Star,
} from 'lucide-react';
import {
  RecentWhiteboardItem,
  formatWhiteboardDate,
  formatWhiteboardFileSize,
} from './WhiteboardRecentStorage';
import { WhiteboardThumbnailPreview } from './WhiteboardThumbnailPreview';
import { WhiteboardRecentActions } from './WhiteboardRecentActions';
import { cn } from '@/lib/utils';

interface WhiteboardRecentListProps {
  boards: RecentWhiteboardItem[];
  searchQuery: string;
  onOpenBoard: (board: RecentWhiteboardItem) => void;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onRevealFolder: (filePath: string, e: React.MouseEvent) => void;
  onRemoveBoard: (board: RecentWhiteboardItem, e: React.MouseEvent) => void;
  onClearSearch?: () => void;
  isPreparing?: boolean;
  preparingId?: string | null;
}

function formatLocation(filePath?: string | null): string {
  if (!filePath) return 'Local workspace';
  const parts = filePath.split(/[/\\]+/).filter(Boolean);
  if (parts.length <= 1) return 'Local workspace';
  const folders = parts.slice(0, -1);
  const solsticeIndex = folders.lastIndexOf('Solstice');
  if (solsticeIndex !== -1) {
    return folders.slice(solsticeIndex).join(' / ');
  }
  return folders.slice(-2).join(' / ');
}

/** Recent Boards section matching Hub, PDF & Docs Home with live vector previews and frosted menus. */
export const WhiteboardRecentList: React.FC<WhiteboardRecentListProps> = ({
  boards,
  searchQuery,
  onOpenBoard,
  onToggleStar,
  onRevealFolder,
  onRemoveBoard,
  onClearSearch,
  isPreparing = false,
  preparingId = null,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortOrder, setSortOrder] = useState<'recent' | 'alphabetical'>('recent');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const q = searchQuery.trim().toLowerCase();
  const filtered = useMemo(() => {
    const result = boards.filter((board) => {
      if (!q) return true;
      return (
        board.title.toLowerCase().includes(q) ||
        (board.filePath && board.filePath.toLowerCase().includes(q)) ||
        (board.format && board.format.toLowerCase().includes(q))
      );
    });

    return [...result].sort((a, b) => {
      if (Boolean(a.starred) !== Boolean(b.starred)) {
        return a.starred ? -1 : 1;
      }
      if (sortOrder === 'alphabetical') {
        return a.title.localeCompare(b.title);
      }
      return b.lastModified - a.lastModified;
    });
  }, [boards, q, sortOrder]);

  const actionProps = {
    onOpenBoard,
    onToggleStar,
    onRevealFolder,
    onDeleteBoard: onRemoveBoard,
  };

  return (
    <section className="pt-6 border-t border-slate-900/[0.06] dark:border-white/[0.07] select-none">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-on-surface">Recent Boards</h2>
          {filtered.length > 0 && (
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              {filtered.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSortOrder((p) => (p === 'recent' ? 'alphabetical' : 'recent'))}
            title={sortOrder === 'recent' ? 'Sort: Last Modified' : 'Sort: Alphabetical'}
            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2e2e34] text-on-surface-variant hover:text-on-surface border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)] transition-colors cursor-pointer"
          >
            <ArrowUpDown className="h-3 w-3 text-slate-400" />
            <span>{sortOrder === 'recent' ? 'Recent' : 'A–Z'}</span>
          </button>

          <div
            className="inline-flex items-center p-1 rounded-xl bg-surface-container-lowest dark:bg-[#252529] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.3)]"
            role="group"
            aria-label="Board layout"
          >
            {(['grid', 'list'] as const).map((mode) => {
              const Icon = mode === 'grid' ? LayoutGrid : ListIcon;
              const label = mode === 'grid' ? 'Grid view' : 'List view';
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  title={label}
                  aria-label={label}
                  className={cn(
                    'p-1.5 rounded-lg transition-colors cursor-pointer',
                    viewMode === mode
                      ? 'bg-[#f6f8fb] dark:bg-[#32323a] text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:shadow-none'
                      : 'text-outline hover:text-on-surface'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.055] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] px-6 py-12 flex flex-col items-center justify-center text-center">
          <div className="w-10 h-10 rounded-xl bg-[#f6f8fb] dark:bg-white/[0.05] text-slate-400 flex items-center justify-center mb-3">
            <PenTool className="w-4 h-4" />
          </div>
          <p className="text-xs font-semibold text-on-surface">
            {q ? `No boards matching "${searchQuery}"` : 'No recent boards yet'}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs">
            {q
              ? 'Try another keyword or clear your search.'
              : 'Boards you sketch or open will appear here with live previews.'}
          </p>
          {q && onClearSearch && (
            <button
              type="button"
              onClick={onClearSearch}
              className="mt-4 h-8 px-3.5 rounded-xl text-xs font-medium bg-[#f6f8fb] dark:bg-[#2e2e34] text-on-surface hover:bg-slate-200/70 dark:hover:bg-[#383842] transition-colors cursor-pointer"
            >
              Clear search
            </button>
          )}
        </div>
      ) : viewMode === 'grid' && filtered.length === 1 ? (
        (() => {
          const board = filtered[0];
          const isItemOpening = isPreparing && preparingId === board.id;
          const size = formatWhiteboardFileSize(board.fileSize);
          return (
            <article
              key={board.id}
              onClick={() => !isPreparing && onOpenBoard(board)}
              className={cn(
                'group relative flex flex-col sm:flex-row rounded-2xl bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2b2b31] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.12)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] transition-all duration-200 cursor-pointer',
                openMenuId === board.id ? 'z-40' : 'hover:-translate-y-0.5 active:scale-[0.992]',
                isPreparing && 'cursor-wait'
              )}
            >
              <div className="w-full sm:w-56 h-36 shrink-0 overflow-hidden rounded-t-2xl sm:rounded-l-2xl sm:rounded-tr-none relative">
                <WhiteboardThumbnailPreview
                  title={board.title}
                  filePath={board.filePath}
                  format={board.format}
                  lastModified={board.lastModified}
                  variant="hero"
                />
                {board.starred && (
                  <div className="absolute top-2.5 left-2.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  </div>
                )}
                {isItemOpening && (
                  <div className="absolute inset-0 bg-white/70 dark:bg-[#141518]/70 backdrop-blur-[1px] flex items-center justify-center">
                    <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 px-5 py-4 flex items-center justify-between gap-4 border-t sm:border-t-0 sm:border-l border-slate-900/[0.045] dark:border-white/[0.06]">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 uppercase">
                    <PenTool className="h-3 w-3" />
                    <span>{board.format || 'board'}</span>
                  </div>
                  <p className="text-sm font-semibold text-on-surface truncate" title={board.title}>
                    {board.title}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    Last edited {formatWhiteboardDate(board.lastModified)}
                    {size ? ` · ${size}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <WhiteboardRecentActions
                    item={board}
                    compact
                    onMenuOpenChange={(open) => setOpenMenuId(open ? board.id : null)}
                    {...actionProps}
                  />
                  <span className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] text-xs font-medium text-on-surface group-hover:bg-slate-900/[0.05] dark:group-hover:bg-[#383842] transition-colors">
                    <span>Resume</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </article>
          );
        })()
      ) : viewMode === 'grid' ? (
        <div
          key="grid"
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 animate-in fade-in duration-150"
        >
          {filtered.map((board) => {
            const isItemOpening = isPreparing && preparingId === board.id;
            const size = formatWhiteboardFileSize(board.fileSize);
            return (
              <article
                key={board.id}
                onClick={() => !isPreparing && onOpenBoard(board)}
                className={cn(
                  'group relative rounded-2xl bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2b2b31] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:shadow-[0_10px_26px_-10px_rgba(15,23,42,0.11)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] transition-all duration-200 cursor-pointer flex flex-col justify-between',
                  openMenuId === board.id ? 'z-40' : 'hover:-translate-y-0.5 active:scale-[0.985]',
                  isPreparing && 'cursor-wait'
                )}
              >
                <div className="h-36 relative overflow-hidden rounded-t-2xl">
                  <WhiteboardThumbnailPreview
                    title={board.title}
                    filePath={board.filePath}
                    format={board.format}
                    lastModified={board.lastModified}
                    variant="card"
                  />
                  {board.starred && (
                    <div className="absolute top-2.5 left-2.5">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    </div>
                  )}
                  {isItemOpening && (
                    <div className="absolute inset-0 bg-white/70 dark:bg-[#1b1b1e]/70 backdrop-blur-[1px] flex items-center justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-slate-500" />
                    </div>
                  )}
                </div>

                {/* Unclipped menu button anchored outside overflow-hidden preview stage */}
                <div className="absolute top-2.5 right-2.5 z-30">
                  <WhiteboardRecentActions
                    item={board}
                    onMenuOpenChange={(open) => setOpenMenuId(open ? board.id : null)}
                    {...actionProps}
                  />
                </div>

                <div className="px-3.5 py-3 border-t border-slate-900/[0.045] dark:border-white/[0.06] flex flex-col gap-1">
                  <h3 className="text-xs font-semibold text-on-surface truncate" title={board.title}>
                    {board.title}
                  </h3>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                    <span className="uppercase font-mono text-[10px]">
                      {size ? `${board.format || 'board'} · ${size}` : board.format || 'board'}
                    </span>
                    <span>{formatWhiteboardDate(board.lastModified)}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div
          key="list"
          className="rounded-2xl border border-slate-900/[0.055] dark:border-transparent bg-surface-container-lowest dark:bg-[#252529] shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] px-2 py-1.5 divide-y divide-slate-900/[0.045] dark:divide-white/[0.06] animate-in fade-in duration-150"
        >
          {filtered.map((board) => {
            const isItemOpening = isPreparing && preparingId === board.id;
            return (
              <div
                key={board.id}
                onClick={() => !isPreparing && onOpenBoard(board)}
                className={cn(
                  'px-3 py-2.5 rounded-xl flex items-center justify-between gap-4 hover:bg-[#f6f8fb] dark:hover:bg-white/[0.04] transition-colors cursor-pointer group',
                  isPreparing && 'cursor-wait'
                )}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {isItemOpening ? (
                    <div className="w-11 h-9 rounded-lg bg-[#fdfaf5] dark:bg-[#26221b] flex items-center justify-center shrink-0">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />
                    </div>
                  ) : (
                    <WhiteboardThumbnailPreview
                      title={board.title}
                      filePath={board.filePath}
                      format={board.format}
                      lastModified={board.lastModified}
                      variant="mini"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-semibold text-on-surface truncate" title={board.title}>
                        {board.title}
                      </h4>
                      {board.starred && (
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                      )}
                    </div>
                    <p
                      className="text-[11px] text-slate-400 dark:text-slate-500 truncate"
                      title={board.filePath || undefined}
                    >
                      {formatLocation(board.filePath)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-400 dark:text-slate-500">
                  {board.fileSize && (
                    <span className="hidden sm:inline font-mono">
                      {formatWhiteboardFileSize(board.fileSize)}
                    </span>
                  )}
                  <span className="font-mono">{formatWhiteboardDate(board.lastModified)}</span>
                  <WhiteboardRecentActions item={board} compact {...actionProps} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
