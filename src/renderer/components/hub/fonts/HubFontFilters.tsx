import React from 'react';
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
  return (
    <div className="space-y-5 mb-6">
      {/* Editorial Underline Tabs + Search / Live Preview Inputs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-3 border-b border-outline-variant/15">
        <div className="flex items-center gap-7">
          <button
            type="button"
            onClick={() => onTabChange('catalog')}
            className={cn(
              'relative pb-2 text-base tracking-tight transition-colors cursor-pointer',
              activeTab === 'catalog'
                ? 'font-semibold text-on-surface'
                : 'font-normal text-outline hover:text-on-surface-variant'
            )}
          >
            <span>Discover</span>
            {activeTab === 'catalog' && (
              <span className="absolute left-0 right-0 -bottom-[1px] mx-auto w-6 h-[2px] rounded-full bg-blue-300 dark:bg-blue-400/70" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('installed')}
            className={cn(
              'relative pb-2 inline-flex items-baseline gap-2 text-base tracking-tight transition-colors cursor-pointer',
              activeTab === 'installed'
                ? 'font-semibold text-on-surface'
                : 'font-normal text-outline hover:text-on-surface-variant'
            )}
          >
            <span>Installed</span>
            <span className="text-xs font-mono text-outline">{totalSuiteAvailable}</span>
            {activeTab === 'installed' && (
              <span className="absolute left-0 right-0 -bottom-[1px] mx-auto w-6 h-[2px] rounded-full bg-blue-300 dark:bg-blue-400/70" />
            )}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative sm:w-52">
            <Type className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none" />
            <input
              type="text"
              value={previewText}
              onChange={(e) => onPreviewTextChange(e.target.value)}
              placeholder="Type preview text..."
              aria-label="Global font preview text"
              className="w-full h-9 pl-9 pr-8 text-xs rounded-full bg-surface-container-low/70 border border-outline-variant/25 text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-outline-variant/60 transition-all"
            />
            {previewText && (
              <button
                type="button"
                onClick={() => onPreviewTextChange('')}
                aria-label="Clear preview text"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-outline hover:text-on-surface transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="relative sm:w-52">
            <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-outline pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Find a font..."
              className="w-full h-9 pl-9 pr-8 text-xs rounded-full bg-surface-container-low/70 border border-outline-variant/25 text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-outline-variant/60 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear font search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-outline hover:text-on-surface transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((c) => {
          const isSelected = selectedCategory === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onCategoryChange(c.id)}
              className={cn(
                'px-3 py-1 rounded-full text-xs transition-all whitespace-nowrap cursor-pointer border',
                isSelected
                  ? 'bg-blue-50/70 dark:bg-blue-950/40 text-blue-700/90 dark:text-blue-300 border-blue-200/60 dark:border-blue-800/40 font-medium'
                  : 'bg-transparent text-on-surface-variant border-transparent hover:bg-surface-container-low/70 hover:text-on-surface'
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
