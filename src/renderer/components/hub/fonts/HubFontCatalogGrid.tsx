import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { GoogleCatalogFont, InstalledFont } from '@shared/types';
import { HubFontCard } from './HubFontCard';
import { cn } from '@/lib/utils';

interface HubFontCatalogGridProps {
  activeTab: 'catalog' | 'installed';
  filterKey: string;
  visibleCatalog: GoogleCatalogFont[];
  remainingCatalogCount: number;
  filteredInstalled: InstalledFont[];
  filteredBuiltin: GoogleCatalogFont[];
  downloadingId: string | null;
  justInstalledId: string | null;
  previewText: string;
  hasActiveFilter: boolean;
  softButtonCls: string;
  onLoadMore: () => void;
  onDownload: (name: string, category: string) => void;
  onDelete: (id: string) => void;
  onResetFilters: () => void;
}

const DEFAULT_SAMPLE = 'The quick brown fox jumps over the lazy dog.';

/** Renders wide font rows inside a full-height bounded scroll region with automatic bottom loading. */
export const HubFontCatalogGrid: React.FC<HubFontCatalogGridProps> = ({
  activeTab,
  filterKey,
  visibleCatalog,
  remainingCatalogCount,
  filteredInstalled,
  filteredBuiltin,
  downloadingId,
  justInstalledId,
  previewText,
  hasActiveFilter,
  softButtonCls,
  onLoadMore,
  onDownload,
  onDelete,
  onResetFilters,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    if (loadTimerRef.current) {
      clearTimeout(loadTimerRef.current);
      loadTimerRef.current = null;
    }
    setIsLoadingMore(false);
  }, [activeTab, filterKey]);

  useEffect(() => {
    return () => {
      if (loadTimerRef.current) clearTimeout(loadTimerRef.current);
    };
  }, []);

  const handleScroll = () => {
    if (activeTab !== 'catalog' || remainingCatalogCount <= 0 || isLoadingMore) return;
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    if (!nearBottom) return;

    setIsLoadingMore(true);
    loadTimerRef.current = setTimeout(() => {
      onLoadMore();
      setIsLoadingMore(false);
      loadTimerRef.current = null;
    }, 450);
  };

  const hasResults =
    activeTab === 'catalog'
      ? visibleCatalog.length > 0
      : filteredBuiltin.length > 0 || filteredInstalled.length > 0;

  if (!hasResults) {
    return (
      <div className="py-16 text-center rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-outline-variant/20 dark:border-transparent shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)]">
        <p className="text-xs text-slate-500 dark:text-[#9696a2]">
          No fonts match your current search or filter.
        </p>
        {hasActiveFilter && (
          <button type="button" onClick={onResetFilters} className={cn(softButtonCls, 'mt-4')}>
            Reset filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      onScroll={handleScroll}
      className="flex-1 min-h-[380px] max-h-[calc(100vh-240px)] overflow-y-auto pt-2 pb-4 px-1 -mx-1"
    >
      {activeTab === 'catalog' ? (
        <div key="catalog" className="animate-in fade-in duration-150">
          <div className="flex flex-col gap-3.5">
            {visibleCatalog.map((f) => {
              const settling = justInstalledId === f.name;
              return (
                <HubFontCard
                  key={f.id}
                  font={f}
                  isInstalled={settling}
                  isDownloading={downloadingId === f.name}
                  showStatusPill={settling}
                  sampleText={f.previewSentence}
                  previewOverride={previewText}
                  onDownload={onDownload}
                />
              );
            })}
          </div>

          {remainingCatalogCount > 0 && (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400 dark:text-slate-500">
              {isLoadingMore ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Loading more fonts...</span>
                </>
              ) : (
                <span className="text-[11px]">Scroll down for more fonts</span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div key="installed" className="animate-in fade-in duration-150 space-y-6">
          {filteredInstalled.length > 0 && (
            <section>
              <h3 className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-2.5 px-0.5">
                Added &amp; Imported
              </h3>
              <div className="flex flex-col gap-3.5">
                {filteredInstalled.map((f) => (
                  <HubFontCard
                    key={f.id}
                    font={f}
                    isInstalled={true}
                    isDownloading={false}
                    sampleText={DEFAULT_SAMPLE}
                    previewOverride={previewText}
                    onDownload={onDownload}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            </section>
          )}

          {filteredBuiltin.length > 0 && (
            <section>
              {filteredInstalled.length > 0 && (
                <h3 className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-2.5 px-0.5">
                  Built-in
                </h3>
              )}
              <div className="flex flex-col gap-3.5">
                {filteredBuiltin.map((f) => (
                  <HubFontCard
                    key={`builtin-${f.id}`}
                    font={f}
                    isInstalled={true}
                    isPreinstalled={true}
                    isDownloading={false}
                    sampleText={f.previewSentence}
                    previewOverride={previewText}
                    onDownload={onDownload}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
