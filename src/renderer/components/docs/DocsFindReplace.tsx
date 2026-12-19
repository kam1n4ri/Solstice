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
    <div className="absolute top-3 right-6 z-40 w-80 rounded-2xl border border-outline-variant/25 dark:border-white/[0.08] bg-white/95 dark:bg-[#1c1d21]/95 backdrop-blur-xl p-3 shadow-[0_18px_40px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.48)] text-xs text-on-surface animate-in fade-in slide-in-from-top-2 duration-150 print:hidden">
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
            className="w-full pl-8 pr-16 py-1.5 rounded-xl bg-[#f6f8fb] dark:bg-[#141518] border border-outline-variant/25 dark:border-white/[0.07] text-on-surface text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06] dark:focus:ring-white/[0.08] transition-all"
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
              'px-1.5 py-1 rounded-lg text-[11px] font-mono transition-colors font-semibold cursor-pointer',
              caseSensitive
                ? 'bg-slate-900/[0.09] dark:bg-white/[0.13] text-on-surface'
                : 'text-slate-400 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] hover:text-on-surface'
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

      {/* Replace Input Row (hidden in read-only Viewing mode) */}
      {(editor?.isEditable ?? true) && (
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
              className="w-full pl-8 pr-2 py-1.5 rounded-xl bg-[#f6f8fb] dark:bg-[#141518] border border-outline-variant/25 dark:border-white/[0.07] text-on-surface text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06] dark:focus:ring-white/[0.08] transition-all"
            />
          </div>

          <button
            type="button"
            onClick={handleReplaceCurrent}
            disabled={matches.length === 0}
            className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-[#f6f8fb] dark:bg-[#141518] hover:bg-slate-200/70 dark:hover:bg-[#24262c] text-on-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Replace
          </button>

          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={matches.length === 0}
            className="px-2.5 py-1.5 rounded-xl text-xs font-medium bg-[#141416] dark:bg-[#f1f3f7] hover:opacity-90 text-white dark:text-[#141416] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            All
          </button>
        </div>
      )}
    </div>
  );
};
