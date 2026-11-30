import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Image as ImageIcon,
  Volume2,
  Sliders,
  LayoutTemplate,
} from 'lucide-react';
import { GOOGLE_FONTS_CATALOG, BUILTIN_SUITE_FONTS } from './HubFontsCatalog';
import { HubFontCard } from './HubFontCard';
import { HubFontFilters, FontCategoryItem } from './HubFontFilters';
import { useHubFonts } from './useHubFonts';
import { cn } from '@/lib/utils';

const CATEGORIES: FontCategoryItem[] = [
  { id: 'all', label: 'All' },
  { id: 'sans-serif', label: 'Sans-Serif' },
  { id: 'serif', label: 'Serif' },
  { id: 'handwriting', label: 'Script' },
  { id: 'display', label: 'Display' },
  { id: 'monospace', label: 'Monospace' },
];

const UPCOMING_LIBRARY_SECTIONS = [
  { id: 'media', label: 'Images & Logos', note: 'Saved stamps and brand marks', icon: ImageIcon },
  { id: 'audio', label: 'Audio & Clips', note: 'Reusable sound beds and cues', icon: Volume2 },
  { id: 'presets', label: 'Presets & Transitions', note: 'Color looks and video effects', icon: Sliders },
  { id: 'templates', label: 'Templates', note: 'Reusable layouts across apps', icon: LayoutTemplate },
];

export const HubFontView: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'catalog' | 'installed'>('catalog');
  const [showFutureSections, setShowFutureSections] = useState(false);

  const {
    installedFonts,
    downloadingId,
    feedback,
    handleDownload,
    handleImportLocal,
    handleDelete,
  } = useHubFonts();

  useEffect(() => {
    const linkId = 'solstice-hub-font-preview-stylesheet';
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Poppins&family=Montserrat&family=Raleway&family=Open+Sans&family=Cinzel&family=DM+Serif+Display&family=Baskervville&family=Cormorant+Garamond&family=Dancing+Script&family=Pacifico&family=Great+Vibes&family=Shadows+Into+Light&family=Bebas+Neue&family=Abril+Fatface&family=Righteous&family=Fira+Code&family=Space+Mono&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  const isInstalledMap = useMemo(() => {
    const map = new Set<string>();
    installedFonts.forEach((f) => map.add(f.name.toLowerCase()));
    return map;
  }, [installedFonts]);

  const filterList = <T extends { name: string; category: string; tagline?: string }>(items: T[]) => {
    const q = searchQuery.toLowerCase().trim();
    return items.filter((f) => {
      const matchesCategory = selectedCategory === 'all' || f.category === selectedCategory;
      const matchesQuery =
        !q ||
        f.name.toLowerCase().includes(q) ||
        (f.tagline?.toLowerCase().includes(q) ?? false) ||
        f.category.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  };

  const filteredBuiltin = useMemo(
    () => filterList(BUILTIN_SUITE_FONTS),
    [selectedCategory, searchQuery]
  );
  const filteredCatalog = useMemo(
    () => filterList(GOOGLE_FONTS_CATALOG),
    [selectedCategory, searchQuery]
  );
  const filteredInstalled = useMemo(
    () => filterList(installedFonts),
    [installedFonts, selectedCategory, searchQuery]
  );

  const totalSuiteAvailable = BUILTIN_SUITE_FONTS.length + installedFonts.length;
  const hasActiveFilter = selectedCategory !== 'all' || searchQuery.trim().length > 0;
  const hasResults =
    activeTab === 'catalog'
      ? filteredCatalog.length > 0
      : filteredBuiltin.length > 0 || filteredInstalled.length > 0;

  return (
    <div className="flex flex-col w-full px-7 pt-4 pb-12 max-w-5xl mx-auto">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold text-on-surface tracking-tight">
            Library
          </h1>
          <span className="text-xs text-outline">
            Fonts &middot; {totalSuiteAvailable} ready
          </span>
        </div>

        <button
          type="button"
          onClick={handleImportLocal}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container border border-outline-variant/25 transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Import Font</span>
        </button>
      </header>

      {feedback && (
        <div
          className={cn(
            'flex items-center gap-2.5 px-4 py-2.5 rounded-xl border mb-5 text-xs animate-in fade-in duration-200',
            feedback.type === 'success'
              ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200/70 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50/70 dark:bg-rose-950/40 border-rose-200/70 dark:border-rose-800/50 text-rose-800 dark:text-rose-300'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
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

      {hasResults ? (
        <div key={activeTab} className="divide-y divide-outline-variant/15 animate-in fade-in duration-150">
          {activeTab === 'catalog' ? (
            filteredCatalog.map((f) => {
              const installed = isInstalledMap.has(f.name.toLowerCase());
              return (
                <HubFontCard
                  key={f.id}
                  font={f}
                  isInstalled={installed}
                  isDownloading={downloadingId === f.name}
                  sampleText={f.previewSentence}
                  previewOverride={previewText}
                  onDownload={() => handleDownload(f.name, f.category)}
                  onDelete={installed ? () => handleDelete(f.name) : undefined}
                />
              );
            })
          ) : (
            <>
              {filteredBuiltin.map((f) => (
                <HubFontCard
                  key={`builtin-${f.id}`}
                  font={f}
                  isInstalled={true}
                  isPreinstalled={true}
                  isDownloading={false}
                  sampleText={f.previewSentence}
                  previewOverride={previewText}
                  onDownload={() => {}}
                />
              ))}
              {filteredInstalled.map((f) => (
                <HubFontCard
                  key={f.id}
                  font={f}
                  isInstalled={true}
                  isDownloading={false}
                  sampleText="The quick brown fox jumps over the lazy dog."
                  previewOverride={previewText}
                  onDownload={() => {}}
                  onDelete={() => handleDelete(f.id)}
                />
              ))}
            </>
          )}
        </div>
      ) : (
        <div className="py-16 text-center rounded-2xl bg-surface-container-low/40 border border-outline-variant/20">
          <p className="text-xs text-on-surface-variant">
            No fonts match your current search or filter.
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="mt-3 px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface-container-lowest border border-outline-variant/30 text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {/* Collapsible Future Library Sections */}
      <div className="mt-10 pt-5 border-t border-outline-variant/15">
        <button
          type="button"
          onClick={() => setShowFutureSections((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-outline hover:text-on-surface transition-colors cursor-pointer"
        >
          <ChevronRight
            className={cn('h-3.5 w-3.5 transition-transform duration-150', showFutureSections && 'rotate-90')}
          />
          <span>Coming to Library ({UPCOMING_LIBRARY_SECTIONS.length})</span>
        </button>

        {showFutureSections && (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 animate-in fade-in slide-in-from-top-2 duration-150">
            {UPCOMING_LIBRARY_SECTIONS.map((item) => {
              const IconComp = item.icon;
              return (
                <div
                  key={item.id}
                  className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/15"
                >
                  <IconComp className="h-4 w-4 text-outline shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-on-surface/85">{item.label}</p>
                    <p className="text-[11px] text-outline mt-0.5 leading-snug">{item.note}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
