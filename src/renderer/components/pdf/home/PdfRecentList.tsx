import React, { useState } from 'react';
import { Folder, Trash2, LayoutGrid, List, Star, BookOpen } from 'lucide-react';
import { RecentPdfItem, formatPdfDate, formatPdfFileSize } from './PdfRecentStorage';
import { cn } from '@/lib/utils';

interface PdfRecentListProps {
  items: RecentPdfItem[];
  searchQuery: string;
  onOpenItem: (item: RecentPdfItem) => void;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onRevealFolder: (filePath: string, e: React.MouseEvent) => void;
  onDeleteItem: (item: RecentPdfItem, e: React.MouseEvent) => void;
}

function formatLocation(filePath: string): string {
  const parts = filePath.split(/[/\\]+/).filter(Boolean);
  if (parts.length <= 1) return 'Local workspace';
  const folders = parts.slice(0, -1);
  const solsticeIndex = folders.lastIndexOf('Solstice');
  if (solsticeIndex !== -1) {
    return folders.slice(solsticeIndex).join(' / ');
  }
  return folders.slice(-2).join(' / ');
}

export const PdfRecentList: React.FC<PdfRecentListProps> = ({
  items,
  searchQuery,
  onOpenItem,
  onToggleStar,
  onRevealFolder,
  onDeleteItem,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filteredItems = items.filter((item) => {
    return (
      !searchQuery ||
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.filePath.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  return (
    <section className="mb-10 select-none">
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-baseline gap-2">
          <h2 className="text-xs font-semibold text-on-surface-variant tracking-wide uppercase">
            Recent PDFs
          </h2>
          {filteredItems.length > 0 && (
            <span className="text-[11px] font-mono text-outline">{filteredItems.length}</span>
          )}
        </div>

        {/* View Switcher */}
        <div
          className="inline-flex items-center p-1 rounded-xl bg-surface-container-low/80 border border-outline-variant/20"
          role="group"
          aria-label="PDF layout"
        >
          {(['grid', 'list'] as const).map((mode) => {
            const Icon = mode === 'grid' ? LayoutGrid : List;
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
                    ? 'bg-surface-container-lowest text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                    : 'text-outline hover:text-on-surface'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="py-14 px-6 flex flex-col items-center justify-center text-center rounded-2xl bg-surface-container-low/45 border border-outline-variant/20">
          <div className="w-11 h-11 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 flex items-center justify-center text-outline mb-3">
            <BookOpen className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-on-surface">
            {searchQuery ? `No PDFs matching "${searchQuery}"` : 'No recent PDFs yet'}
          </p>
          <p className="text-xs text-on-surface-variant mt-1 max-w-xs">
            {searchQuery
              ? 'Try another keyword or clear your search.'
              : 'Drop a PDF above or browse files to open it here.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div
          key="grid"
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 animate-in fade-in duration-150"
        >
          {filteredItems.map((item) => (
            <article
              key={item.id}
              onClick={() => onOpenItem(item)}
              className="p-3.5 rounded-2xl bg-surface-container-lowest dark:bg-surface-container/70 dark:hover:bg-surface-container/95 border border-outline-variant/30 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.06)] hover:border-rose-200/80 dark:hover:border-rose-800/50 hover:-translate-y-0.5 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div className="h-32 rounded-xl bg-surface-container-low/65 border border-outline-variant/15 flex items-center justify-center relative overflow-hidden mb-3">
                <span className="font-caveat text-3xl font-bold text-rose-500/75 dark:text-rose-400/80 lowercase tracking-wide select-none group-hover:scale-105 transition-transform">
                  pdf
                </span>

                {item.starred && (
                  <div className="absolute top-2.5 left-2.5 text-amber-400">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  </div>
                )}

                <div className="absolute top-2 right-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity bg-surface-container-lowest/95 backdrop-blur-sm p-1 rounded-lg border border-outline-variant/25 shadow-xs">
                  <button
                    type="button"
                    onClick={(e) => onToggleStar(item.id, e)}
                    className={cn(
                      'p-1 rounded hover:bg-surface-container cursor-pointer',
                      item.starred ? 'text-amber-500' : 'text-outline hover:text-amber-500'
                    )}
                    title={item.starred ? 'Unstar document' : 'Star document'}
                  >
                    <Star className={cn('w-3.5 h-3.5', item.starred && 'fill-amber-400 text-amber-500')} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onRevealFolder(item.filePath, e)}
                    className="p-1 rounded hover:bg-surface-container text-outline hover:text-on-surface cursor-pointer"
                    title="Reveal in folder"
                  >
                    <Folder className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onDeleteItem(item, e)}
                    className="p-1 rounded hover:bg-rose-50/70 dark:hover:bg-rose-950/40 text-outline hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    title="Delete document"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h3
                className="text-xs font-semibold text-on-surface group-hover:text-rose-600/90 dark:group-hover:text-rose-400 transition-colors truncate"
                title={item.title}
              >
                {item.title.replace(/\.pdf$/i, '')}.pdf
              </h3>

              <div className="mt-2.5 pt-2 border-t border-outline-variant/15 flex items-center justify-between text-[11px] text-outline">
                <span>{item.fileSize ? formatPdfFileSize(item.fileSize) : '—'}</span>
                <span>{formatPdfDate(item.lastModified)}</span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div
          key="list"
          className="rounded-2xl border border-outline-variant/25 bg-surface-container-lowest px-2 py-1 divide-y divide-outline-variant/15 animate-in fade-in duration-150"
        >
          {filteredItems.map((item) => (
            <div
              key={item.id}
              onClick={() => onOpenItem(item)}
              className="px-3 py-2.5 rounded-xl flex items-center justify-between gap-4 hover:bg-surface-container-low/70 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-10 shrink-0 font-caveat text-lg font-bold lowercase text-rose-500/85 dark:text-rose-400 leading-none select-none">
                  pdf
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-xs font-medium text-on-surface group-hover:text-rose-600/90 dark:group-hover:text-rose-400 transition-colors truncate">
                      {item.title.replace(/\.pdf$/i, '')}.pdf
                    </h4>
                    {item.starred && (
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-outline truncate" title={item.filePath}>
                    {formatLocation(item.filePath)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 text-[11px] text-outline">
                {item.fileSize && <span className="hidden sm:inline font-mono">{formatPdfFileSize(item.fileSize)}</span>}
                <span className="font-mono">{formatPdfDate(item.lastModified)}</span>

                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => onToggleStar(item.id, e)}
                    className={cn(
                      'p-1.5 rounded-lg hover:bg-surface-container cursor-pointer',
                      item.starred ? 'text-amber-500' : 'text-outline hover:text-amber-500'
                    )}
                    title={item.starred ? 'Unstar document' : 'Star document'}
                  >
                    <Star className={cn('w-3.5 h-3.5', item.starred && 'fill-amber-400 text-amber-500')} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onRevealFolder(item.filePath, e)}
                    className="p-1.5 rounded-lg hover:bg-surface-container text-outline hover:text-on-surface cursor-pointer"
                    title="Reveal in folder"
                  >
                    <Folder className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onDeleteItem(item, e)}
                    className="p-1.5 rounded-lg hover:bg-rose-50/70 dark:hover:bg-rose-950/40 text-outline hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    title="Delete document"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
