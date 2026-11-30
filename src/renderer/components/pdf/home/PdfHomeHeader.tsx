import React from 'react';
import { Search, X } from 'lucide-react';
import { PdfHomeTab } from './PdfHomeSidebar';

interface PdfHomeHeaderProps {
  activeTab: PdfHomeTab;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const PdfHomeHeader: React.FC<PdfHomeHeaderProps> = ({
  activeTab,
  searchQuery,
  onSearchChange,
}) => {
  return (
    <header className="w-full pt-6 pb-5 flex items-center justify-between gap-4 select-none font-sans shrink-0">
      <h1 className="text-xl font-semibold text-on-surface tracking-tight">
        {activeTab === 'home' ? 'Home' : 'PDF Tools'}
      </h1>

      <div className="relative w-64 sm:w-72">
        <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-outline pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={activeTab === 'tools' ? 'Filter tools...' : 'Search PDFs or tools...'}
          className="w-full h-9 pl-9 pr-8 text-xs rounded-full bg-surface-container-low/80 border border-outline-variant/25 focus:border-outline-variant/60 text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-outline hover:text-on-surface cursor-pointer"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </header>
  );
};
