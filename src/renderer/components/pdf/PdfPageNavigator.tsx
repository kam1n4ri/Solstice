import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PdfPageNavigatorProps {
  currentPage: number;
  numPages: number;
  onPageChange: (pageNumber: number) => void;
}

export const PdfPageNavigator: React.FC<PdfPageNavigatorProps> = ({
  currentPage,
  numPages,
  onPageChange,
}) => {
  const [localInput, setLocalInput] = useState<string>(String(currentPage));

  useEffect(() => {
    setLocalInput(String(currentPage));
  }, [currentPage]);

  const commitPage = () => {
    const parsed = parseInt(localInput.trim(), 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= numPages) {
      if (parsed !== currentPage) {
        onPageChange(parsed);
      }
    } else {
      setLocalInput(String(currentPage));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commitPage();
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setLocalInput(String(currentPage));
      e.currentTarget.blur();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (currentPage < numPages) onPageChange(currentPage + 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (currentPage > 1) onPageChange(currentPage - 1);
    }
  };

  return (
    <div className="flex items-center gap-0.5 text-slate-600 dark:text-slate-300 select-none">
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer active:scale-[0.94]"
        title="Previous Page (PageUp / Left Arrow)"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>

      <div className="flex items-center gap-1 text-[11px] font-mono text-slate-400 px-0.5">
        <input
          type="text"
          value={localInput}
          onChange={(e) => setLocalInput(e.target.value)}
          onBlur={commitPage}
          onKeyDown={handleKeyDown}
          className="w-8 h-7 text-center text-xs font-semibold text-on-surface bg-[#f6f8fb] dark:bg-[#1c1e24] hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] focus:bg-[#f6f8fb] dark:focus:bg-[#2b2f3a] rounded-xl focus:outline-none transition-colors"
          title="Jump to Page (Type and press Enter)"
        />
        <span className="text-slate-300 dark:text-slate-600 font-sans">/</span>
        <span className="text-slate-500 dark:text-slate-400 font-medium pr-0.5">{numPages}</span>
      </div>

      <button
        type="button"
        disabled={currentPage >= numPages}
        onClick={() => onPageChange(Math.min(numPages, currentPage + 1))}
        className="w-7 h-7 rounded-xl flex items-center justify-center text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] disabled:opacity-30 disabled:hover:bg-transparent transition-colors cursor-pointer active:scale-[0.94]"
        title="Next Page (PageDown / Right Arrow)"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
