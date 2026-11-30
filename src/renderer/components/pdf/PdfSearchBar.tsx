import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, ChevronUp, ChevronDown, X, CaseSensitive } from 'lucide-react';
import { PDFDocumentProxy } from './pdfjsSetup';
import { PdfSearchHighlightState } from './pdfSearchHighlight';

interface SearchMatch {
  pageNumber: number;
  pageMatchIndex: number;
}

interface PdfSearchBarProps {
  isOpen: boolean;
  onClose: () => void;
  doc: PDFDocumentProxy | null;
  onJumpToPage: (pageNumber: number) => void;
  onSearchStateChange?: (state: PdfSearchHighlightState) => void;
  initialQuery?: string;
}

export const PdfSearchBar: React.FC<PdfSearchBarProps> = ({
  isOpen,
  onClose,
  doc,
  onJumpToPage,
  onSearchStateChange,
  initialQuery,
}) => {
  const [query, setQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [matches, setMatches] = useState<SearchMatch[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isSearching, setIsSearching] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Auto-focus input when opened & set initial query if provided
  useEffect(() => {
    if (isOpen) {
      if (initialQuery !== undefined) {
        setQuery(initialQuery);
      }
      setTimeout(() => {
        inputRef.current?.focus();
        if (initialQuery) {
          inputRef.current?.select();
        }
      }, 50);
    } else {
      setQuery('');
      setMatches([]);
      setCurrentIndex(-1);
    }
  }, [isOpen, initialQuery]);

  // Execute full-text search across document pages
  const performSearch = useCallback(async () => {
    const trimmed = query.trim();
    if (!trimmed || !doc) {
      setMatches([]);
      setCurrentIndex(-1);
      return;
    }

    setIsSearching(true);
    const results: SearchMatch[] = [];
    const searchTerm = caseSensitive ? trimmed : trimmed.toLowerCase();

    try {
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item: any) => item.str || '')
          .join(' ');

        const target = caseSensitive ? pageText : pageText.toLowerCase();
        let pos = target.indexOf(searchTerm);
        let pageMatchIndex = 0;

        while (pos !== -1) {
          results.push({ pageNumber: p, pageMatchIndex });
          pageMatchIndex += 1;
          pos = target.indexOf(searchTerm, pos + searchTerm.length);
        }
      }

      setMatches(results);
      if (results.length > 0) {
        setCurrentIndex(0);
        onJumpToPage(results[0].pageNumber);
      } else {
        setCurrentIndex(-1);
      }
    } catch (err) {
      console.warn('PDF search error:', err);
    } finally {
      setIsSearching(false);
    }
  }, [query, caseSensitive, doc, onJumpToPage]);

  // Debounced search on query change
  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch();
    }, 250);
    return () => clearTimeout(timer);
  }, [performSearch]);

  // Sync highlighted matches & active match index to the rendered pages
  useEffect(() => {
    if (!onSearchStateChange) return;
    if (!isOpen || !query.trim()) {
      onSearchStateChange({
        query: '',
        caseSensitive,
        activePageNumber: null,
        activeMatchInPage: null,
      });
      return;
    }
    const active = currentIndex >= 0 ? matches[currentIndex] : undefined;
    onSearchStateChange({
      query: query.trim(),
      caseSensitive,
      activePageNumber: active?.pageNumber ?? null,
      activeMatchInPage: active?.pageMatchIndex ?? null,
    });
  }, [isOpen, query, caseSensitive, matches, currentIndex, onSearchStateChange]);

  const handleNext = () => {
    if (matches.length === 0) return;
    const nextIdx = (currentIndex + 1) % matches.length;
    setCurrentIndex(nextIdx);
    onJumpToPage(matches[nextIdx].pageNumber);
  };

  const handlePrev = () => {
    if (matches.length === 0) return;
    const prevIdx = (currentIndex - 1 + matches.length) % matches.length;
    setCurrentIndex(prevIdx);
    onJumpToPage(matches[prevIdx].pageNumber);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Enter') {
      if (e.shiftKey) {
        handlePrev();
      } else {
        handleNext();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="no-print absolute top-4 right-6 z-30 flex items-center gap-1.5 p-1.5 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-md border border-outline-variant/30 shadow-[0_8px_30px_rgba(0,0,0,0.12)] text-xs font-sans animate-in fade-in slide-in-from-top-2 duration-150 select-none">
      <div className="flex items-center gap-1.5 pl-2.5 pr-1.5">
        <Search className="w-3.5 h-3.5 text-on-surface-variant" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Find in document..."
          className="w-40 sm:w-52 py-1 text-xs text-on-surface placeholder:text-on-surface-variant/60 bg-transparent focus:outline-none font-medium"
        />
      </div>

      {/* Match Count Indicator */}
      <div className="text-[11px] font-mono font-medium text-on-surface-variant px-1.5 min-w-[50px] text-center">
        {isSearching
          ? '...'
          : query
          ? matches.length > 0
            ? `${currentIndex + 1}/${matches.length}`
            : '0/0'
          : ''}
      </div>

      {/* Case Sensitive Switch */}
      <button
        onClick={() => setCaseSensitive(!caseSensitive)}
        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
          caseSensitive
            ? 'bg-rose-50/90 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/50 font-bold'
            : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70'
        }`}
        title="Match Case"
      >
        <CaseSensitive className="w-3.5 h-3.5" />
      </button>

      {/* Previous / Next Match Buttons */}
      <div className="flex items-center gap-0.5 border-l border-outline-variant/25 pl-1">
        <button
          disabled={matches.length === 0}
          onClick={handlePrev}
          className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
          title="Previous Match (Shift+Enter)"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>

        <button
          disabled={matches.length === 0}
          onClick={handleNext}
          className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70 disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer"
          title="Next Match (Enter)"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Close Search */}
      <button
        onClick={onClose}
        className="p-1.5 rounded-lg hover:bg-surface-container/70 text-on-surface-variant hover:text-on-surface transition-colors ml-0.5 cursor-pointer"
        title="Close (Esc)"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
