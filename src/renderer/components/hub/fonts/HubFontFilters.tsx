import React, { useLayoutEffect, useRef, useState } from 'react';
import { Search, Type, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FontCategoryItem {
  id: string;
  label: string;
}

interface HubFontFiltersProps {
  activeTab: 'catalog' | 'installed';
  onTabChange: (tab: 'catalog' | 'installed') => void;
  totalSuiteAvailable: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  previewText: string;
  onPreviewTextChange: (text: string) => void;
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  categories: FontCategoryItem[];
}

export const HubFontFilters: React.FC<HubFontFiltersProps> = ({
  activeTab,
  onTabChange,
  totalSuiteAvailable,
  searchQuery,
  onSearchChange,
  previewText,
  onPreviewTextChange,
  selectedCategory,
  onCategoryChange,
  categories,
}) => {
  const [inputMode, setInputMode] = useState<'search' | 'preview'>('search');
  const inputRef = useRef<HTMLInputElement>(null);

  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const btn = btnRefs.current[selectedCategory];
    if (!btn) return;
    setPillStyle({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
  }, [selectedCategory, categories]);

  const handleModeChange = (mode: 'search' | 'preview') => {
    setInputMode(mode);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const activeValue = inputMode === 'search' ? searchQuery : previewText;
  const handleActiveChange = (val: string) => {
    if (inputMode === 'search') {
      onSearchChange(val);
    } else {
      onPreviewTextChange(val);
    }
  };

  return (
    <div className="space-y-4 mb-4 shrink-0">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Segmented Discover / Installed Switcher */}
        <div
          className="inline-flex items-center p-1 rounded-xl bg-slate-200/55 dark:bg-[#252529] self-start"
          role="tablist"
          aria-label="Fonts view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'catalog'}
            onClick={() => onTabChange('catalog')}
            className={cn(
              'px-3.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer border',
              activeTab === 'catalog'
                ? 'bg-surface-container-lowest dark:bg-[#34343c] text-on-surface font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-none border-outline-variant/25 dark:border-transparent'
                : 'bg-transparent text-slate-500 dark:text-[#9696a2] border-transparent hover:text-on-surface'
            )}
          >
            Discover
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'installed'}
            onClick={() => onTabChange('installed')}
            className={cn(
              'inline-flex items-baseline gap-1.5 px-3.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer border',
              activeTab === 'installed'
                ? 'bg-surface-container-lowest dark:bg-[#34343c] text-on-surface font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-none border-outline-variant/25 dark:border-transparent'
                : 'bg-transparent text-slate-500 dark:text-[#9696a2] border-transparent hover:text-on-surface'
            )}
          >
            <span>Installed</span>
            <span className="text-[10px] font-mono text-slate-400 dark:text-[#868692]">
              {totalSuiteAvailable}
            </span>
          </button>
        </div>

        {/* Sleek Search / Preview Bar with Minimal Icon Switch */}
        <div className="flex items-center w-full md:w-80 lg:w-96 h-10 pl-1.5 pr-2.5 rounded-xl bg-surface-container-lowest dark:bg-[#252529] shadow-[0_1px_3px_rgba(15,23,42,0.05)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.28)] border border-outline-variant/25 dark:border-transparent focus-within:ring-2 focus-within:ring-slate-900/[0.05] dark:focus-within:bg-[#2b2b31] dark:focus-within:ring-white/[0.10] transition-all">
          <div
            role="group"
            aria-label="Input mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100/90 dark:bg-[#1c1c20] shrink-0"
          >
            <button
              type="button"
              onClick={() => handleModeChange('search')}
              aria-pressed={inputMode === 'search'}
              title="Search fonts"
              aria-label="Search fonts mode"
              className={cn(
                'relative h-7 w-7 rounded-md flex items-center justify-center transition-all cursor-pointer',
                inputMode === 'search'
                  ? 'bg-surface-container-lowest dark:bg-[#34343c] text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.08)] dark:shadow-none'
                  : 'text-slate-400 dark:text-[#7c7c88] hover:text-on-surface'
              )}
            >
              <Search className="h-3.5 w-3.5" />
              {inputMode !== 'search' && searchQuery.trim().length > 0 && (
                <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-slate-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleModeChange('preview')}
              aria-pressed={inputMode === 'preview'}
              title="Preview custom text across all fonts"
              aria-label="Preview text mode"
              className={cn(
                'relative h-7 w-7 rounded-md flex items-center justify-center transition-all cursor-pointer',
                inputMode === 'preview'
                  ? 'bg-surface-container-lowest dark:bg-[#34343c] text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.08)] dark:shadow-none'
                  : 'text-slate-400 dark:text-[#7c7c88] hover:text-on-surface'
              )}
            >
              <Type className="h-3.5 w-3.5" />
              {inputMode !== 'preview' && previewText.length > 0 && (
                <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-slate-400" />
              )}
            </button>
          </div>

          <input
            ref={inputRef}
            type="text"
            value={activeValue}
            onChange={(e) => handleActiveChange(e.target.value)}
            placeholder={
              inputMode === 'search'
                ? 'Find a font...'
                : 'Preview text across all fonts...'
            }
            aria-label={
              inputMode === 'search' ? 'Search fonts' : 'Global font preview text'
            }
            className="flex-1 min-w-0 h-full px-3 text-xs bg-transparent text-on-surface placeholder:text-slate-400 dark:placeholder:text-[#7a7a86] outline-none"
          />

          {activeValue && (
            <button
              type="button"
              onClick={() => handleActiveChange('')}
              aria-label={inputMode === 'search' ? 'Clear search' : 'Reset preview text'}
              className="p-1 rounded-md text-slate-400 hover:text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Borderless Gliding Pill Category Tabs */}
      <div
        ref={trackRef}
        className="relative inline-flex items-center gap-1 overflow-x-auto max-w-full no-scrollbar"
      >
        {pillStyle.ready && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 rounded-lg bg-slate-900/[0.06] dark:bg-[#2c2c33] transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            style={{ left: pillStyle.left, width: pillStyle.width }}
          />
        )}
        {categories.map((c) => {
          const isSelected = selectedCategory === c.id;
          return (
            <button
              key={c.id}
              ref={(el) => {
                btnRefs.current[c.id] = el;
              }}
              type="button"
              onClick={() => onCategoryChange(c.id)}
              className={cn(
                'relative z-10 px-3 py-1.5 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer',
                isSelected
                  ? 'text-on-surface font-medium'
                  : 'text-slate-500 dark:text-[#9696a2] hover:text-on-surface'
              )}
            >
              {c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
