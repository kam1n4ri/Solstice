import React, { useState, useMemo } from 'react';
import {
  FileText,
  LayoutGrid,
  List as ListIcon,
  Trash2,
  ArrowUpDown,
  FolderOpen,
  Plus,
  Loader2,
} from 'lucide-react';
import { RecentDocItem, formatDocsDate } from './DocsRecentStorage';
import { DocsThumbnailPreview } from './DocsThumbnailPreview';
import { cn } from '@/lib/utils';

interface DocsRecentListProps {
  documents: RecentDocItem[];
  searchQuery: string;
  onOpenDocument: (doc: RecentDocItem) => void;
  onRemoveDocument: (doc: RecentDocItem, e: React.MouseEvent) => void;
  onOpenFilePicker: () => void;
  onCreateNew: () => void;
  onClearSearch?: () => void;
  isPreparing?: boolean;
  preparingId?: string | null;
}

export const DocsRecentList: React.FC<DocsRecentListProps> = ({
  documents,
  searchQuery,
  onOpenDocument,
  onRemoveDocument,
  onOpenFilePicker,
  onCreateNew,
  onClearSearch,
  isPreparing = false,
  preparingId = null,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortOrder, setSortOrder] = useState<'recent' | 'alphabetical'>('recent');

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const result = documents.filter((doc) => {
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        (doc.filePath && doc.filePath.toLowerCase().includes(q)) ||
        (doc.snippet && doc.snippet.toLowerCase().includes(q)) ||
        doc.format.toLowerCase().includes(q)
      );
    });

    if (sortOrder === 'alphabetical') {
      return [...result].sort((a, b) => a.title.localeCompare(b.title));
    }
    return [...result].sort((a, b) => b.lastModified - a.lastModified);
  }, [documents, searchQuery, sortOrder]);

  return (
    <section className="select-none space-y-4">
      {/* Controls Row */}
      <div className="flex items-center justify-between gap-3 text-on-surface">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-xs font-semibold text-on-surface-variant tracking-wide uppercase">
            Recent documents
          </h2>
          {filtered.length > 0 && (
            <span className="text-[11px] font-mono text-outline">{filtered.length}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSortOrder((p) => (p === 'recent' ? 'alphabetical' : 'recent'))}
            title={sortOrder === 'recent' ? 'Sort: Last Modified' : 'Sort: Alphabetical'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low border border-outline-variant/20 transition-colors cursor-pointer"
          >
            <ArrowUpDown className="h-3 w-3 text-outline" />
            <span>{sortOrder === 'recent' ? 'Recent' : 'A–Z'}</span>
          </button>

          <div
            className="inline-flex items-center p-1 rounded-xl bg-surface-container-low/80 border border-outline-variant/20"
            role="group"
            aria-label="Document layout"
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
                      ? 'bg-surface-container-lowest text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                      : 'text-outline hover:text-on-surface'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty State or Documents */}
      {filtered.length === 0 ? (
        <div className="py-16 px-6 flex flex-col items-center justify-center text-center rounded-2xl bg-surface-container-low/45 border border-outline-variant/20">
          <div className="h-11 w-11 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 flex items-center justify-center text-outline mb-3">
            <FileText className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-on-surface">
            {searchQuery ? `No documents matching "${searchQuery}"` : 'No documents yet'}
          </p>
          <p className="text-xs text-on-surface-variant mt-1 max-w-xs">
            {searchQuery
              ? 'Try another search term or clear your search.'
              : 'Start a fresh document or open an existing Word, Markdown, or text file.'}
          </p>
          <div className="mt-4 flex items-center gap-2 flex-wrap justify-center">
            {searchQuery && onClearSearch ? (
              <button
                type="button"
                onClick={onClearSearch}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface-container-lowest border border-outline-variant/30 text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
              >
                Clear search
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onCreateNew}
                  disabled={isPreparing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-blue-50/80 dark:bg-blue-950/40 text-blue-700/90 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 hover:bg-blue-100/80 transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Document</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenFilePicker}
                  disabled={isPreparing}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface-container-lowest border border-outline-variant/30 text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>Open File</span>
                </button>
              </>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div
          key="grid"
          className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 animate-in fade-in duration-150"
        >
          {filtered.map((doc) => {
            const isItemOpening = isPreparing && preparingId === doc.id;
            return (
              <article
                key={doc.id}
                onClick={() => !isPreparing && onOpenDocument(doc)}
                className={cn(
                  'group flex flex-col text-left cursor-pointer rounded-2xl bg-surface-container-lowest dark:bg-surface-container/70 dark:hover:bg-surface-container/95 border border-outline-variant/30 dark:border-white/[0.08] hover:border-blue-200/80 dark:hover:border-blue-800/50 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 transition-all duration-150 overflow-hidden',
                  isPreparing && 'cursor-wait'
                )}
              >
                <div className="w-full aspect-[1/1.12] bg-surface-container-low/50 p-2.5 border-b border-outline-variant/15 relative overflow-hidden">
                  <div className="w-full h-full rounded-xl overflow-hidden border border-outline-variant/20 bg-surface-container-lowest relative">
                    <DocsThumbnailPreview
                      title={doc.title}
                      snippet={doc.snippet}
                      previewHtml={doc.previewHtml}
                    />
                    {isItemOpening && (
                      <div className="absolute inset-0 bg-surface-container-lowest/80 backdrop-blur-[1px] flex items-center justify-center">
                        <Loader2 className="h-5 w-5 animate-spin text-outline" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3.5 flex flex-col justify-between gap-2">
                  <span className="text-xs font-semibold text-on-surface truncate group-hover:text-blue-600/90 dark:group-hover:text-blue-400 transition-colors">
                    {doc.title}
                  </span>
                  <div className="flex items-center justify-between text-[11px] text-outline">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-[10px] font-mono uppercase text-blue-600/80 dark:text-blue-400">
                        {doc.format}
                      </span>
                      <span>&middot;</span>
                      <span className="truncate">{formatDocsDate(doc.lastModified)}</span>
                    </div>
                    <button
                      type="button"
                      disabled={isPreparing}
                      onClick={(e) => onRemoveDocument(doc, e)}
                      title="Remove or delete document"
                      className="p-1 rounded-lg text-outline hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 transition-colors opacity-0 group-hover:opacity-100 disabled:pointer-events-none cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div
          key="list"
          className="divide-y divide-outline-variant/15 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 px-2 py-1 animate-in fade-in duration-150"
        >
          {filtered.map((doc) => {
            const isItemOpening = isPreparing && preparingId === doc.id;
            return (
              <div
                key={doc.id}
                onClick={() => !isPreparing && onOpenDocument(doc)}
                className={cn(
                  'flex items-center justify-between gap-4 px-3 py-2.5 rounded-xl hover:bg-surface-container-low/70 cursor-pointer transition-colors group',
                  isPreparing && 'cursor-wait'
                )}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-12 shrink-0 text-[11px] font-mono uppercase text-blue-600/85 dark:text-blue-400">
                    {isItemOpening ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      doc.format
                    )}
                  </span>
                  <span className="text-xs font-medium text-on-surface truncate group-hover:text-blue-600/90 dark:group-hover:text-blue-400 transition-colors">
                    {doc.title}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] text-outline font-mono">
                    {formatDocsDate(doc.lastModified)}
                  </span>
                  <button
                    type="button"
                    disabled={isPreparing}
                    onClick={(e) => onRemoveDocument(doc, e)}
                    title="Remove or delete document"
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-outline hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 transition-all disabled:pointer-events-none cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
