import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface PdfToolHeaderProps {
  title: string;
  fileName?: string;
  onClose: () => void;
  rightAction?: React.ReactNode;
}

/** Shared Light/Dark header bar for standalone offline PDF tools matching Hub surfaces. */
export const PdfToolHeader: React.FC<PdfToolHeaderProps> = ({
  title,
  fileName,
  onClose,
  rightAction,
}) => {
  return (
    <header className="h-14 px-6 border-b border-slate-900/[0.06] dark:border-white/[0.07] bg-surface-container-lowest dark:bg-[#242730] flex items-center justify-between gap-4 shrink-0 select-none">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onClose}
          className="h-8 w-8 rounded-xl text-slate-500 dark:text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          title="Back to PDF Home (Esc)"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-xs font-semibold text-on-surface tracking-tight shrink-0">
            {title}
          </h1>
          {fileName && (
            <>
              <span className="text-xs text-slate-300 dark:text-slate-600 shrink-0">·</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-sm">
                {fileName}
              </span>
            </>
          )}
        </div>
      </div>

      {rightAction && <div className="flex items-center gap-2 shrink-0">{rightAction}</div>}
    </header>
  );
};
