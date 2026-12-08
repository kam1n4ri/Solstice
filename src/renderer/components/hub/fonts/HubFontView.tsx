import React, { useState, useMemo, useEffect } from 'react';
import { Plus, WifiOff } from 'lucide-react';
import { GoogleCatalogFont } from '@shared/types';
import { GOOGLE_FONTS_CATALOG, BUILTIN_SUITE_FONTS } from './HubFontsCatalog';
import {
  ensureFontPreviewStylesheets,
  loadFullGoogleFontsCatalog,
} from './googleFontsDirectory';
import { HubFontCatalogGrid } from './HubFontCatalogGrid';
import { HubFontFilters, FontCategoryItem } from './HubFontFilters';
import { HubToast } from '../HubToast';
import { useHubFonts } from './useHubFonts';

const CATEGORIES: FontCategoryItem[] = [
  { id: 'all', label: 'All' },
  { id: 'sans-serif', label: 'Sans-Serif' },
  { id: 'serif', label: 'Serif' },
  { id: 'handwriting', label: 'Script' },
  { id: 'display', label: 'Display' },
  { id: 'monospace', label: 'Monospace' },
];

const VISIBLE_BATCH = 24;

const SOFT_BUTTON_CLS =
  'h-9 inline-flex items-center gap-2 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-surface-container text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.26),inset_0_1px_0_rgba(255,255,255,0.04)] border border-outline-variant/25 dark:border-white/[0.06] hover:bg-white dark:hover:bg-[#2b2f3a] active:scale-[0.98] transition-all cursor-pointer';

export const HubFontView: React.FC = () => {
  const [catalogFonts, setCatalogFonts] = useState<GoogleCatalogFont[]>(GOOGLE_FONTS_CATALOG);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'catalog' | 'installed'>('catalog');
  const [visibleCount, setVisibleCount] = useState(VISIBLE_BATCH);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [previewLoadFailed, setPreviewLoadFailed] = useState(false);

  const {
    installedFonts,
    downloadingId,
    justInstalledId,
    feedback,
    dismissFeedback,
    handleDownload,
    handleImportLocal,
    handleDelete,
  } = useHubFonts();

  useEffect(() => {
    let alive = true;
    loadFullGoogleFontsCatalog().then((full) => {
      if (alive && full.length > GOOGLE_FONTS_CATALOG.length) {
        setCatalogFonts(full);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setPreviewLoadFailed(false);
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    setVisibleCount(VISIBLE_BATCH);
  }, [selectedCategory, searchQuery, activeTab]);

  const builtinNameSet = useMemo(
    () => new Set(BUILTIN_SUITE_FONTS.map((f) => f.name.toLowerCase())),
    []
  );

  const nonBuiltinInstalled = useMemo(
    () => installedFonts.filter((f) => !builtinNameSet.has(f.name.toLowerCase())),
    [installedFonts, builtinNameSet]
  );

  const isInstalledMap = useMemo(
    () => new Set(installedFonts.map((f) => f.name.toLowerCase())),
    [installedFonts]
  );

  const filterList = <T extends { name: string; category: string; tagline?: string }>(items: T[]) => {
    const q = searchQuery.toLowerCase().trim();
    return items.filter(
      (f) =>
        (selectedCategory === 'all' || f.category === selectedCategory) &&
        (!q ||
          f.name.toLowerCase().includes(q) ||
          (f.tagline?.toLowerCase().includes(q) ?? false) ||
          f.category.toLowerCase().includes(q))
    );
  };

  const filteredBuiltin = useMemo(
    () => filterList(BUILTIN_SUITE_FONTS),
    [selectedCategory, searchQuery]
  );
  const filteredCatalog = useMemo(
    () =>
      filterList(
        catalogFonts.filter(
          (f) =>
            !builtinNameSet.has(f.name.toLowerCase()) &&
            (!isInstalledMap.has(f.name.toLowerCase()) ||
              justInstalledId === f.name)
        )
      ),
    [catalogFonts, builtinNameSet, isInstalledMap, justInstalledId, selectedCategory, searchQuery]
  );
  const filteredInstalled = useMemo(
    () => filterList(nonBuiltinInstalled),
    [nonBuiltinInstalled, selectedCategory, searchQuery]
  );

  const visibleCatalog = useMemo(
    () => filteredCatalog.slice(0, visibleCount),
    [filteredCatalog, visibleCount]
  );
  const remainingCatalogCount = filteredCatalog.length - visibleCatalog.length;

  useEffect(() => {
    if (activeTab !== 'catalog' || visibleCatalog.length === 0) return;
    ensureFontPreviewStylesheets(
      visibleCatalog.map((f) => f.name),
      setPreviewLoadFailed
    );
  }, [activeTab, visibleCatalog]);

  const totalSuiteAvailable = BUILTIN_SUITE_FONTS.length + nonBuiltinInstalled.length;
  const hasActiveFilter = selectedCategory !== 'all' || searchQuery.trim().length > 0;

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full max-w-5xl mx-auto px-8 pt-6 pb-8">
      <header className="mb-5 shrink-0 flex items-center justify-between gap-4">
        <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
          Library
        </h1>

        <button
          type="button"
          onClick={handleImportLocal}
          className={SOFT_BUTTON_CLS}
        >
          <Plus className="h-3.5 w-3.5 shrink-0" />
          <span>Import Font</span>
        </button>
      </header>

      {activeTab === 'catalog' && (!isOnline || previewLoadFailed) && (
        <div className="shrink-0 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-50/65 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-amber-800/90 dark:text-amber-300 text-xs mb-4">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>
            You are offline — un-installed Discover previews fall back to your system font, while your Installed and Built-in fonts continue working offline.
          </span>
        </div>
      )}

      <HubFontFilters
        activeTab={activeTab}
        onTabChange={setActiveTab}
        totalSuiteAvailable={totalSuiteAvailable}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        previewText={previewText}
        onPreviewTextChange={setPreviewText}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        categories={CATEGORIES}
      />

      <HubFontCatalogGrid
        activeTab={activeTab}
        filterKey={`${selectedCategory}::${searchQuery}`}
        visibleCatalog={visibleCatalog}
        remainingCatalogCount={remainingCatalogCount}
        filteredInstalled={filteredInstalled}
        filteredBuiltin={filteredBuiltin}
        downloadingId={downloadingId}
        justInstalledId={justInstalledId}
        previewText={previewText}
        hasActiveFilter={hasActiveFilter}
        softButtonCls={SOFT_BUTTON_CLS}
        onLoadMore={() => setVisibleCount((prev) => prev + VISIBLE_BATCH)}
        onDownload={handleDownload}
        onDelete={handleDelete}
        onResetFilters={() => {
          setSearchQuery('');
          setSelectedCategory('all');
        }}
      />

      <HubToast toast={feedback} onDismiss={dismissFeedback} />
    </div>
  );
};
