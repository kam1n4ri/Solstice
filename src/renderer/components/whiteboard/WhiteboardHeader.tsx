import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, CloudCheck, Folder, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { WhiteboardExportMenu } from './WhiteboardExportMenu';

export type WhiteboardExportFormat = 'png' | 'svg' | 'excalidraw' | 'json';

interface WhiteboardHeaderProps {
  title: string;
  onTitleChange: (newTitle: string) => void;
  statusText: string;
  currentFilePath: string | null;
  onSaveAs?: () => void;
  onExport: (format: WhiteboardExportFormat) => void;
  onBackToHome?: () => void;
}

/** Monochrome Solstice Whiteboard editor header matching Docs & PDF headers. */
export const WhiteboardHeader: React.FC<WhiteboardHeaderProps> = ({
  title,
  onTitleChange,
  statusText,
  currentFilePath,
  onSaveAs,
  onExport,
  onBackToHome,
}) => {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [localTitle, setLocalTitle] = useState(title);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLocalTitle(title);
  }, [title]);

  useEffect(
    () => () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    []
  );

  const commitTitle = (val?: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const trimmed = (val !== undefined ? val : localTitle).trim();
    const finalTitle = trimmed || 'Untitled whiteboard';
    if (finalTitle !== title) onTitleChange(finalTitle);
  };

  const handleTitleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalTitle(val);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => commitTitle(val), 450);
  };

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
      toastTimerRef.current = null;
    }, 3200);
  };

  const handleRevealFolder = () => {
    if (currentFilePath && window.solsticeAPI?.revealInFolder) {
      window.solsticeAPI.revealInFolder(currentFilePath);
    } else {
      showToast('Draw on the board first — it auto-saves into Documents / Solstice / Whiteboards.');
    }
  };

  const isSaving = statusText === 'Saving...' || statusText === 'Unsaved changes';

  return (
    <header className="h-12 bg-[#f6f8fb] dark:bg-[#141416] border-b border-slate-900/[0.06] dark:border-transparent px-3.5 flex items-center justify-between gap-3 select-none shrink-0 z-40 relative">
      {/* Left: Return, Wordmark, Title, Folder, Quiet Status */}
      <div className="flex items-center gap-2 min-w-0">
        {onBackToHome && (
          <button
            type="button"
            onClick={() => {
              commitTitle();
              onBackToHome();
            }}
            title="Return to Whiteboard Home"
            className="h-8 w-8 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        <div
          onClick={() => {
            if (!onBackToHome) return;
            commitTitle();
            onBackToHome();
          }}
          title={onBackToHome ? 'Return to Whiteboard Home' : undefined}
          className={cn(
            'flex items-baseline whitespace-nowrap select-none shrink-0 pr-0.5',
            onBackToHome && 'cursor-pointer hover:opacity-80 transition-opacity'
          )}
        >
          <span className="text-base font-bold tracking-tight text-on-surface">
            Solstice
          </span>
          <span className="font-caveat text-xl font-bold text-[#b87d2e] dark:text-[#e6b96c] ml-1.5 lowercase tracking-wide leading-none">
            whiteboard
          </span>
        </div>

        <div className="h-4 w-px bg-slate-900/[0.08] dark:bg-white/[0.08] mx-1 shrink-0" />

        <input
          ref={titleInputRef}
          type="text"
          value={localTitle}
          onChange={handleTitleInputChange}
          onBlur={() => commitTitle()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitTitle();
              titleInputRef.current?.blur();
            } else if (e.key === 'Escape') {
              if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
                debounceTimerRef.current = null;
              }
              setLocalTitle(title);
              titleInputRef.current?.blur();
            }
          }}
          placeholder="Untitled whiteboard"
          className="h-7 text-[14px] font-semibold tracking-[-0.01em] text-on-surface bg-transparent hover:bg-slate-900/[0.045] dark:hover:bg-white/[0.06] focus:bg-surface-container-lowest dark:focus:bg-[#252529] px-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/[0.07] dark:focus:ring-white/[0.10] transition-colors w-44 sm:w-64 truncate"
          title="Click to rename board"
        />

        <button
          type="button"
          onClick={handleRevealFolder}
          title={currentFilePath ? `Show in folder (${currentFilePath})` : 'Auto-saves into Whiteboards folder'}
          className={cn(
            'p-1.5 rounded-lg transition-colors shrink-0 cursor-pointer',
            currentFilePath
              ? 'text-slate-500 dark:text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
              : 'text-slate-300 dark:text-slate-600 hover:text-slate-400'
          )}
        >
          <Folder className="h-3.5 w-3.5" />
        </button>

        <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 ml-1 min-w-0">
          <CloudCheck
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              isSaving && 'animate-pulse text-slate-500 dark:text-slate-300'
            )}
          />
          <span className="truncate">{statusText}</span>
        </div>
      </div>

      <WhiteboardExportMenu onExport={onExport} onSaveAs={onSaveAs} />

      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-2 bg-white/95 dark:bg-[#252529]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-transparent text-xs text-on-surface shadow-[0_12px_30px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.55)] rounded-xl animate-in fade-in duration-150">
          <Info className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-1 p-0.5 rounded-md text-slate-400 hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </header>
  );
};
