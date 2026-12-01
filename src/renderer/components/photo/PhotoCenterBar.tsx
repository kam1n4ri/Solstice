import React, { useEffect, useRef, useState } from 'react';
import { Download, FileCode, Image as ImageIcon, Redo2, Undo2 } from 'lucide-react';

interface PhotoCenterBarProps {
  canvasSizeLabel: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onExport: (format: 'png' | 'jpg' | 'webp' | 'solphoto') => void;
}

export const PhotoCenterBar: React.FC<PhotoCenterBarProps> = ({
  canvasSizeLabel,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onExport,
}) => {
  const [showExport, setShowExport] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showExport) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowExport(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowExport(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [showExport]);

  return (
    <div className="h-10 px-2 flex items-center justify-between gap-2 select-none shrink-0 z-30 relative">
      <span className="font-mono text-[11px] text-outline px-2.5 py-1 rounded-full bg-surface-container-lowest/80 dark:bg-surface-container/60 border border-outline-variant/20 dark:border-white/[0.07]">
        {canvasSizeLabel}
      </span>

      <div className="flex items-center gap-2 shrink-0">
        <div className="flex items-center gap-0.5 bg-surface-container-lowest/90 dark:bg-surface-container/75 border border-outline-variant/25 dark:border-white/[0.08] rounded-full p-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70 disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="p-1.5 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70 disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setShowExport((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full bg-fuchsia-50/85 dark:bg-fuchsia-950/45 hover:bg-fuchsia-100/80 dark:hover:bg-fuchsia-900/55 text-fuchsia-800/90 dark:text-fuchsia-200 border border-fuchsia-200/70 dark:border-fuchsia-800/50 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export</span>
          </button>

          {showExport && (
            <div className="absolute right-0 top-full mt-1.5 w-52 bg-surface-container-lowest dark:bg-surface-container rounded-2xl border border-outline-variant/30 dark:border-white/[0.1] shadow-2xl py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
              {(
                [
                  { fmt: 'png', label: 'PNG Image (.png)', icon: ImageIcon },
                  { fmt: 'jpg', label: 'JPEG Image (.jpg)', icon: ImageIcon },
                  { fmt: 'webp', label: 'WebP Image (.webp)', icon: ImageIcon },
                ] as const
              ).map(({ fmt, label, icon: Icon }) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setShowExport(false);
                    onExport(fmt);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-1.5 text-xs text-on-surface hover:bg-surface-container/70 dark:hover:bg-white/[0.06] cursor-pointer text-left"
                >
                  <Icon className="h-3.5 w-3.5 text-outline" />
                  <span>{label}</span>
                </button>
              ))}
              <div className="h-px bg-outline-variant/20 dark:bg-white/[0.08] my-1" />
              <button
                type="button"
                onClick={() => {
                  setShowExport(false);
                  onExport('solphoto');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-1.5 text-xs text-on-surface hover:bg-surface-container/70 dark:hover:bg-white/[0.06] cursor-pointer text-left"
              >
                <FileCode className="h-3.5 w-3.5 text-fuchsia-700/80 dark:text-fuchsia-300" />
                <span>Photo Project (.solphoto)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
