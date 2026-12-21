import React, { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  LayoutGrid,
  List,
  Star,
} from 'lucide-react';
import { RecentPdfItem, formatPdfDate, formatPdfFileSize } from './PdfRecentStorage';
import { PdfPageThumb } from './PdfPageThumb';
import { PdfRecentActions } from './PdfRecentActions';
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

function displayFileName(title: string): string {
  return `${title.replace(/\.pdf$/i, '')}.pdf`;
}

/** Recent PDFs list with live Page 1 thumbnails, featured single card, and grid/list toggle. */
export const PdfRecentList: React.FC<PdfRecentListProps> = ({
  items,
  searchQuery,
  onOpenItem,
  onToggleStar,
  onRevealFolder,
  onDeleteItem,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const q = searchQuery.trim().toLowerCase();
  const filteredItems = items.filter((item) => {
    return (
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.filePath.toLowerCase().includes(q)
    );
  });

  const actionProps = { onOpenItem, onToggleStar, onRevealFolder, onDeleteItem };

  return (
    <section className="pt-6 border-t border-slate-900/[0.06] dark:border-white/[0.06] select-none">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-on-surface">Recent PDFs</h2>
          {filteredItems.length > 0 && (
            <span className="text-[11px] text-slate-400 dark:text-[#7a7a86]">
              {filteredItems.length}
            </span>
          )}
        </div>

        <div
          className="inline-flex items-center p-1 rounded-xl bg-surface-container-lowest dark:bg-[#252529] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.24)]"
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
                    ? 'bg-[#f6f8fb] dark:bg-[#34343c] text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:shadow-none'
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
        <div className="rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.055] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] px-6 py-12 flex flex-col items-center justify-center text-center">
          <div className="w-10 h-10 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] text-slate-400 dark:text-[#9898a6] flex items-center justify-center mb-3">
            <BookOpen className="w-4 h-4" />
          </div>
          <p className="text-xs font-semibold text-on-surface">
            {q ? `No PDFs matching "${searchQuery}"` : 'No recent PDFs yet'}
          </p>
          <p className="text-xs text-slate-400 dark:text-[#868692] mt-1 max-w-xs">
            {q
              ? 'Try another keyword or clear your search.'
              : 'PDFs you open or create will appear here with live page previews.'}
          </p>
        </div>
      ) : viewMode === 'grid' && filteredItems.length === 1 ? (
        (() => {
          const item = filteredItems[0];
          const fileName = displayFileName(item.title);
          const size = formatPdfFileSize(item.fileSize);
          return (
            <article
              key={item.id}
              onClick={() => onOpenItem(item)}
              className={cn(
                'group relative flex flex-col sm:flex-row rounded-2xl bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2a2a2f] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.06)] hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.32)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] transition-all duration-200 cursor-pointer',
                openMenuId === item.id ? 'z-40' : 'hover:-translate-y-0.5 active:scale-[0.992]'
              )}
            >
              <div className="w-full sm:w-52 h-36 shrink-0 overflow-hidden rounded-t-2xl sm:rounded-l-2xl sm:rounded-tr-none relative">
                <PdfPageThumb
                  filePath={item.filePath}
                  fileName={fileName}
                  lastModified={item.lastModified}
                  variant="hero"
                />
                {item.starred && (
                  <div className="absolute top-2.5 left-2.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 px-5 py-4 flex items-center justify-between gap-4 border-t sm:border-t-0 sm:border-l border-slate-900/[0.045] dark:border-white/[0.06]">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    <BookOpen className="h-3 w-3" />
                    <span>PDF</span>
                  </div>
                  <p className="text-sm font-semibold text-on-surface truncate" title={fileName}>
                    {fileName}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    Last opened {formatPdfDate(item.lastModified)}
                    {size ? ` · ${size}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <PdfRecentActions
                    item={item}
                    compact
                    onMenuOpenChange={(open) => setOpenMenuId(open ? item.id : null)}
                    {...actionProps}
                  />
                  <span className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] text-xs font-medium text-on-surface group-hover:bg-slate-900/[0.05] dark:group-hover:bg-[#3b3b44] transition-colors">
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
          {filteredItems.map((item) => {
            const fileName = displayFileName(item.title);
            const size = formatPdfFileSize(item.fileSize);
            return (
              <article
                key={item.id}
                onClick={() => onOpenItem(item)}
                className={cn(
                  'group relative rounded-2xl bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2a2a2f] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_26px_-10px_rgba(15,23,42,0.11)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.32)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] transition-all duration-200 cursor-pointer flex flex-col justify-between',
                  openMenuId === item.id ? 'z-40' : 'hover:-translate-y-0.5 active:scale-[0.985]'
                )}
              >
                <div className="h-36 relative overflow-hidden rounded-t-2xl">
                  <PdfPageThumb
                    filePath={item.filePath}
                    fileName={fileName}
                    lastModified={item.lastModified}
                    variant="card"
                  />
                  {item.starred && (
                    <div className="absolute top-2.5 left-2.5">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    </div>
                  )}
                </div>

                {/* Unclipped menu button anchored outside overflow-hidden preview stage */}
                <div className="absolute top-2.5 right-2.5 z-30">
                  <PdfRecentActions
                    item={item}
                    onMenuOpenChange={(open) => setOpenMenuId(open ? item.id : null)}
                    {...actionProps}
                  />
                </div>

                <div className="px-3.5 py-3 border-t border-slate-900/[0.045] dark:border-white/[0.06] flex flex-col gap-1">
                  <h3
                    className="text-xs font-semibold text-on-surface truncate"
                    title={fileName}
                  >
                    {fileName}
                  </h3>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                    <span>{size || 'PDF'}</span>
                    <span>{formatPdfDate(item.lastModified)}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div
          key="list"
          className="rounded-2xl border border-slate-900/[0.055] dark:border-transparent bg-surface-container-lowest dark:bg-[#252529] shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] px-2 py-1.5 divide-y divide-slate-900/[0.045] dark:divide-white/[0.06] animate-in fade-in duration-150"
        >
          {filteredItems.map((item) => {
            const fileName = displayFileName(item.title);
            return (
              <div
                key={item.id}
                onClick={() => onOpenItem(item)}
                className="px-3 py-2.5 rounded-xl flex items-center justify-between gap-4 hover:bg-[#f6f8fb] dark:hover:bg-white/[0.04] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <PdfPageThumb
                    filePath={item.filePath}
                    fileName={fileName}
                    lastModified={item.lastModified}
                    variant="mini"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-semibold text-on-surface truncate" title={fileName}>
                        {fileName}
                      </h4>
                      {item.starred && (
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate" title={item.filePath}>
                      {formatLocation(item.filePath)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-400 dark:text-slate-500">
                  {item.fileSize && (
                    <span className="hidden sm:inline font-mono">
                      {formatPdfFileSize(item.fileSize)}
                    </span>
                  )}
                  <span className="font-mono">{formatPdfDate(item.lastModified)}</span>
                  <PdfRecentActions item={item} compact {...actionProps} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
