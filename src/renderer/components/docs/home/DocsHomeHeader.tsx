import React from 'react';
import { FolderOpen, Loader2, Plus } from 'lucide-react';

interface DocsHomeHeaderProps {
  onNewDocument: () => void;
  onOpenFile: () => void;
  isPreparing?: boolean;
  preparingBlank?: boolean;
}

export const DocsHomeHeader: React.FC<DocsHomeHeaderProps> = ({
  onNewDocument,
  onOpenFile,
  isPreparing = false,
  preparingBlank = false,
}) => {
  return (
    <header className="h-14 shrink-0 px-6 flex items-center justify-between gap-4 border-b border-outline-variant/15 select-none">
      {/* Signature Solstice Docs Logo */}
      <div className="flex items-baseline select-none shrink-0">
        <span className="text-[19px] font-bold tracking-tight text-on-surface">
          Solstice
        </span>
        <span className="font-caveat text-2xl font-bold text-blue-600/90 dark:text-blue-400 ml-1.5 lowercase tracking-wide leading-none">
          docs
        </span>
      </div>

      {/* Primary Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenFile}
          disabled={isPreparing}
          title="Open file from computer (Ctrl+O)"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/25 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>Open File</span>
        </button>

        <button
          type="button"
          onClick={onNewDocument}
          disabled={isPreparing}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-blue-700/90 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
        >
          {preparingBlank ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
          <span>{preparingBlank ? 'Creating...' : 'New Document'}</span>
        </button>
      </div>
    </header>
  );
};
