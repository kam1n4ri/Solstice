import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Search, ChevronUp, ChevronDown, X, CaseSensitive } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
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
  const searchSeqRef = useRef(0);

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
    const seq = ++searchSeqRef.current;
    const trimmed = query.trim();
    if (!trimmed || !doc) {
      setMatches([]);
      setCurrentIndex(-1);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const results: SearchMatch[] = [];
    const searchTerm = caseSensitive ? trimmed : trimmed.toLowerCase();

    try {
      for (let p = 1; p <= doc.numPages; p++) {
        if (seq !== searchSeqRef.current) return;
        const page = await doc.getPage(p);
        if (seq !== searchSeqRef.current) return;
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item: any) => (typeof item.str === 'string' ? item.str : ''))
          .filter((s: string) => s.length > 0)
          .reduce((acc: string, chunk: string) => {
            if (!acc) return chunk;
            return /\s$/.test(acc) || /^\s/.test(chunk) ? acc + chunk : `${acc} ${chunk}`;
          }, '');

        const target = caseSensitive ? pageText : pageText.toLowerCase();
        let pos = target.indexOf(searchTerm);
        let pageMatchIndex = 0;

        while (pos !== -1) {
          results.push({ pageNumber: p, pageMatchIndex });
          pageMatchIndex += 1;
          pos = target.indexOf(searchTerm, pos + searchTerm.length);
        }
      }

      if (seq !== searchSeqRef.current) return;
      setMatches(results);
      if (results.length > 0) {
        setCurrentIndex(0);
        onJumpToPage(results[0].pageNumber);
      } else {
        setCurrentIndex(-1);
      }
    } catch (err) {
      if (seq === searchSeqRef.current) console.warn('PDF search error:', err);
    } finally {
      if (seq === searchSeqRef.current) setIsSearching(false);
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

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 440, damping: 32 }}
          className="no-print absolute top-16 right-5 z-30 flex items-center gap-1 p-1.5 rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.07] dark:border-transparent shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.55)] text-xs font-sans select-none"
        >
          <div className="flex items-center gap-2 pl-2.5 pr-1">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Find in document..."
              className="w-40 sm:w-52 py-1 text-xs text-on-surface placeholder:text-slate-400 bg-transparent focus:outline-none font-medium"
            />
          </div>

          <div className="text-[11px] font-mono font-medium text-slate-400 px-1.5 min-w-[46px] text-center">
            {isSearching
              ? '...'
              : query
              ? matches.length > 0
                ? `${currentIndex + 1}/${matches.length}`
                : '0/0'
              : ''}
          </div>

          <button
            type="button"
            onClick={() => setCaseSensitive(!caseSensitive)}
            className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors cursor-pointer active:scale-[0.94] ${
              caseSensitive
                ? 'bg-slate-900/[0.09] text-[#141416] dark:bg-white/[0.15] dark:text-white font-semibold'
                : 'text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07]'
            }`}
            title="Match Case"
          >
            <CaseSensitive className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-900/[0.07] dark:bg-white/[0.08] mx-0.5" />

          <button
            type="button"
            disabled={matches.length === 0}
            onClick={handlePrev}
            className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer active:scale-[0.94]"
            title="Previous Match (Shift+Enter)"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={matches.length === 0}
            onClick={handleNext}
            className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer active:scale-[0.94]"
            title="Next Match (Enter)"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-xl flex items-center justify-center hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] text-slate-400 hover:text-on-surface transition-colors cursor-pointer active:scale-[0.94]"
            title="Close (Esc)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
