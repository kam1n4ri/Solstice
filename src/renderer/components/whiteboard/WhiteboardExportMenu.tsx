import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Copy,
  Download,
  FileCode,
  Image as ImageIcon,
  Save,
} from 'lucide-react';
import type { WhiteboardExportFormat } from './WhiteboardHeader';

interface WhiteboardExportMenuProps {
  onExport: (format: WhiteboardExportFormat) => void;
  onSaveAs?: () => void;
}

/** Frosted monochrome Export & Save Copy menu for the Whiteboard header. */
export const WhiteboardExportMenu: React.FC<WhiteboardExportMenuProps> = ({
  onExport,
  onSaveAs,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const itemClass =
    'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Export or save copy"
        aria-expanded={open}
        className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#1c1d21] text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.28)] border border-outline-variant/25 dark:border-white/[0.08] hover:bg-white dark:hover:bg-[#24262c] active:scale-[0.98] inline-flex items-center gap-1.5 transition-all cursor-pointer"
      >
        <Download className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
        <span>Export</span>
        <ChevronDown className="h-3 w-3 text-slate-400" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-52 p-1.5 rounded-2xl bg-white/95 dark:bg-[#1c1d21]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_18px_40px_-10px_rgba(15,23,42,0.20)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.48)] z-50 animate-in fade-in zoom-in-95 duration-100 select-none"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onExport('png');
            }}
            className={itemClass}
          >
            <ImageIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>PNG Image (.png)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onExport('svg');
            }}
            className={itemClass}
          >
            <FileCode className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>SVG Vector (.svg)</span>
          </button>

          <div className="my-1 border-t border-slate-900/[0.06] dark:border-white/[0.08]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onExport('excalidraw');
            }}
            className={itemClass}
          >
            <Copy className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>Excalidraw File (.excalidraw)</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onExport('json');
            }}
            className={itemClass}
          >
            <FileCode className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>JSON Snapshot (.json)</span>
          </button>

          {onSaveAs && (
            <>
              <div className="my-1 border-t border-slate-900/[0.06] dark:border-white/[0.08]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onSaveAs();
                }}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left"
              >
                <span className="flex items-center gap-2.5">
                  <Save className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span>Save Copy As...</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                  ⇧⌘S
                </span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
