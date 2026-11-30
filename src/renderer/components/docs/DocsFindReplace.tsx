import React from 'react';
import { Editor } from '@tiptap/react';
import { Search, ChevronDown, ChevronUp, X, Replace } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDocsFindReplace } from './useDocsFindReplace';

interface DocsFindReplaceProps {
  editor: Editor | null;
  isOpen: boolean;
  onClose: () => void;
  focusTrigger?: number;
}

export const DocsFindReplace: React.FC<DocsFindReplaceProps> = ({
  editor,
  isOpen,
  onClose,
  focusTrigger,
}) => {
  const {
    searchTerm,
    setSearchTerm,
    replaceTerm,
    setReplaceTerm,
    matches,
    currentIndex,
    caseSensitive,
    setCaseSensitive,
    searchInputRef,
    handleClose,
    handleNext,
    handlePrev,
    handleReplaceCurrent,
    handleReplaceAll,
  } = useDocsFindReplace({ editor, isOpen, onClose, focusTrigger });

  if (!isOpen) return null;

  return (
    <div className="absolute top-3 right-6 z-40 w-80 rounded-2xl border border-outline-variant/30 bg-surface-container-lowest/95 backdrop-blur-md p-3 shadow-xl text-xs text-on-surface animate-in fade-in slide-in-from-top-2 duration-150 print:hidden">
      {/* Top Header & Search Input */}
      <div className="flex items-center gap-2 mb-2">
        <div className="relative flex-1 flex items-center">
          <Search className="absolute left-2.5 h-3.5 w-3.5 text-outline" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (e.shiftKey) handlePrev();
                else handleNext();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                handleClose();
              }
            }}
            placeholder="Find in document..."
            className="w-full pl-8 pr-16 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/25 text-on-surface text-xs placeholder:text-outline focus:outline-none focus:border-blue-300/70 focus:bg-surface-container-lowest transition-colors"
          />
          {searchTerm && (
            <span className="absolute right-2 text-[10px] font-mono text-outline">
              {matches.length > 0 ? `${currentIndex + 1} / ${matches.length}` : '0 / 0'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handlePrev}
            disabled={matches.length === 0}
            title="Previous match (Shift+Enter)"
            className="p-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={matches.length === 0}
            title="Next match (Enter)"
            className="p-1 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCaseSensitive((prev) => !prev)}
            title="Match case"
            className={cn(
              'px-1.5 py-0.5 rounded text-[11px] font-mono transition-colors font-semibold border cursor-pointer',
              caseSensitive
                ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200/70 dark:border-blue-800/50'
                : 'text-outline hover:bg-surface-container border-transparent'
            )}
          >
            Aa
          </button>
          <button
            type="button"
            onClick={handleClose}
            title="Close (Esc)"
            className="p-1 rounded hover:bg-surface-container text-outline hover:text-on-surface ml-0.5 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Replace Input Row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 flex items-center">
          <Replace className="absolute left-2.5 h-3.5 w-3.5 text-outline" />
          <input
            type="text"
            value={replaceTerm}
            onChange={(e) => setReplaceTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleReplaceCurrent();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                handleClose();
              }
            }}
            placeholder="Replace with..."
            className="w-full pl-8 pr-2 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/25 text-on-surface text-xs placeholder:text-outline focus:outline-none focus:border-blue-300/70 focus:bg-surface-container-lowest transition-colors"
          />
        </div>

        <button
          type="button"
          onClick={handleReplaceCurrent}
          disabled={matches.length === 0}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-surface-container-low hover:bg-surface-container border border-outline-variant/25 text-on-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          Replace
        </button>

        <button
          type="button"
          onClick={handleReplaceAll}
          disabled={matches.length === 0}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-blue-700/90 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          All
        </button>
      </div>
    </div>
  );
};
