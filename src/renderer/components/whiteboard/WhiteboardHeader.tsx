import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Folder,
  Download,
  FileCode,
  Image as ImageIcon,
  Info,
  X,
} from 'lucide-react';

interface WhiteboardHeaderProps {
  title: string;
  onTitleChange: (newTitle: string) => void;
  statusText: string;
  currentFilePath: string | null;
  onSaveAs?: () => void;
  onExport: (format: 'png' | 'svg' | 'json') => void;
  onBackToHome?: () => void;
}

export const WhiteboardHeader: React.FC<WhiteboardHeaderProps> = ({
  title,
  onTitleChange,
  statusText,
  currentFilePath,
  onExport,
  onBackToHome,
}) => {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // Close export dropdown on outside click or Escape key
  useEffect(() => {
    if (!showExportMenu) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowExportMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showExportMenu]);

  const handleRevealFolder = () => {
    if (currentFilePath && window.solsticeAPI?.revealInFolder) {
      window.solsticeAPI.revealInFolder(currentFilePath);
    } else {
      setToastMessage('Board is auto-saved in Documents/Solstice/Whiteboards');
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  const isSaved = statusText === 'All changes saved';

  return (
    <header className="h-12 bg-surface-container-low/85 dark:bg-surface/95 backdrop-blur-md border-b border-outline-variant/25 px-3 flex items-center justify-between select-none shrink-0 z-40 relative">
      {/* Left: Return, Brand, Title, Folder, Status */}
      <div className="flex items-center gap-2 min-w-0">
        {onBackToHome && (
          <button
            type="button"
            onClick={onBackToHome}
            title="Return to Whiteboards"
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        <div
          onClick={onBackToHome}
          title={onBackToHome ? 'Return to Whiteboard Home' : undefined}
          className={`flex items-baseline whitespace-nowrap select-none shrink-0 pr-0.5 ${
            onBackToHome ? 'cursor-pointer hover:opacity-80 transition-opacity' : ''
          }`}
        >
          <span className="text-base font-bold tracking-tight text-on-surface">
            Solstice
          </span>
          <span className="font-caveat text-xl font-bold text-amber-600/90 dark:text-amber-400 ml-1 lowercase tracking-wide leading-none">
            whiteboard
          </span>
        </div>

        <div className="h-4 w-px bg-outline-variant/30 mx-1 shrink-0" />

        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              (e.target as HTMLInputElement).blur();
            }
          }}
          placeholder="Untitled whiteboard"
          className="h-7 text-sm font-medium text-on-surface bg-transparent hover:bg-surface-container/60 focus:bg-surface-container-lowest px-2 rounded-lg border border-transparent hover:border-outline-variant/30 focus:border-amber-300/80 dark:focus:border-amber-700/70 focus:ring-1 focus:ring-amber-300/60 dark:focus:ring-amber-700/50 focus:outline-none transition-colors w-40 sm:w-64 truncate"
          title="Click to rename board"
        />

        <button
          type="button"
          onClick={handleRevealFolder}
          title="Show working copy in file explorer"
          className="p-1.5 rounded-lg hover:bg-amber-50/75 dark:hover:bg-amber-950/40 text-outline hover:text-amber-700 dark:hover:text-amber-300 transition-colors cursor-pointer shrink-0"
        >
          <Folder className="h-3.5 w-3.5" />
        </button>

        <span className="hidden sm:inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-surface-container-lowest/75 border border-outline-variant/20 text-[11px] font-medium text-on-surface-variant shrink-0">
          <span
            className={`h-1.5 w-1.5 rounded-full shrink-0 ${
              isSaved ? 'bg-emerald-500/80' : 'bg-amber-500 animate-pulse'
            }`}
          />
          <span>{statusText}</span>
        </span>
      </div>

      {/* Right: Export Control */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div ref={exportMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setShowExportMenu((prev) => !prev)}
            title="Export whiteboard"
            aria-expanded={showExportMenu}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100/80 dark:hover:bg-amber-900/50 text-amber-800/90 dark:text-amber-200 border border-amber-200/70 dark:border-amber-800/50 active:scale-[0.98] transition-all cursor-pointer shadow-sm"
          >
            <Download className="h-3.5 w-3.5 text-amber-700/90 dark:text-amber-300" />
            <span>Export</span>
          </button>

          {showExportMenu && (
            <div className="absolute right-0 top-full mt-1.5 w-48 bg-surface-container-lowest rounded-xl border border-outline-variant/30 shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100 select-none">
              <button
                type="button"
                onClick={() => {
                  setShowExportMenu(false);
                  onExport('png');
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-on-surface hover:bg-surface-container/60 transition-colors cursor-pointer text-left"
              >
                <ImageIcon className="h-3.5 w-3.5 text-sky-600/80 dark:text-sky-400" />
                <span>PNG Image (.png)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExportMenu(false);
                  onExport('svg');
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-on-surface hover:bg-surface-container/60 transition-colors cursor-pointer text-left"
              >
                <FileCode className="h-3.5 w-3.5 text-amber-600/85 dark:text-amber-400" />
                <span>SVG Vector (.svg)</span>
              </button>
              <div className="h-px bg-outline-variant/20 my-1" />
              <button
                type="button"
                onClick={() => {
                  setShowExportMenu(false);
                  onExport('json');
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-on-surface hover:bg-surface-container/60 transition-colors cursor-pointer text-left"
              >
                <FileCode className="h-3.5 w-3.5 text-amber-700/80 dark:text-amber-300" />
                <span>JSON Snapshot (.json)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Non-blocking Toast */}
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-1.5 bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface shadow-lg rounded-xl animate-in fade-in duration-150">
          <Info className="h-3.5 w-3.5 text-amber-600/90 dark:text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-1 p-0.5 rounded-md text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </header>
  );
};
