import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, FolderOpen, Plus, Search, X } from 'lucide-react';
import { CANVAS_PRESETS, CanvasPreset } from '../engine/photoDefaults';

interface PhotoHomeHeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenFile: () => void;
  onCreateBlank: () => void;
  onSelectPreset: (preset: CanvasPreset) => void;
  onCreateCustom: (w: number, h: number, transparent: boolean) => void;
}

export const PhotoHomeHeader: React.FC<PhotoHomeHeaderProps> = ({
  searchQuery,
  onSearchChange,
  onOpenFile,
  onCreateBlank,
  onSelectPreset,
  onCreateCustom,
}) => {
  const [showNewMenu, setShowNewMenu] = useState(false);
  const [customW, setCustomW] = useState(1600);
  const [customH, setCustomH] = useState(1000);
  const [transparentBg, setTransparentBg] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showNewMenu) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setShowNewMenu(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowNewMenu(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [showNewMenu]);

  return (
    <header className="h-16 shrink-0 px-7 border-b border-outline-variant/15 dark:border-white/[0.06] flex items-center justify-between gap-4 select-none relative z-30">
      <div className="flex items-baseline whitespace-nowrap shrink-0">
        <span className="text-[19px] font-bold tracking-tight text-on-surface">Solstice</span>
        <span className="font-caveat text-2xl font-bold text-fuchsia-700/80 dark:text-fuchsia-300/90 ml-1.5 lowercase leading-none">
          photo
        </span>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="relative hidden sm:flex items-center w-60">
          <Search className="w-3.5 h-3.5 text-outline absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search gallery..."
            className="w-full h-9 pl-8 pr-7 rounded-full bg-surface-container-low/80 dark:bg-surface-container/70 border border-outline-variant/25 dark:border-white/[0.08] text-xs text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest dark:focus:bg-surface-container focus:border-fuchsia-300/70 dark:focus:border-fuchsia-700/60 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 p-0.5 rounded-full text-outline hover:text-on-surface cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenFile}
          className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-full text-xs font-medium bg-surface-container-low/80 dark:bg-surface-container/70 hover:bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant/25 dark:border-white/[0.08] active:scale-[0.98] transition-all cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5 text-outline" />
          <span>Open Photo</span>
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setShowNewMenu((v) => !v)}
            className="h-9 inline-flex items-center gap-1.5 px-4 rounded-full text-xs font-medium bg-fuchsia-50/85 dark:bg-fuchsia-950/40 hover:bg-fuchsia-100/80 dark:hover:bg-fuchsia-900/50 text-fuchsia-800/90 dark:text-fuchsia-200 border border-fuchsia-200/70 dark:border-fuchsia-800/50 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Canvas</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          {showNewMenu && (
            <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-surface-container-lowest dark:bg-surface-container border border-outline-variant/30 dark:border-white/[0.1] shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="space-y-0.5">
                {CANVAS_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setShowNewMenu(false);
                      onSelectPreset(preset);
                    }}
                    className="w-full px-3 py-2 rounded-xl hover:bg-surface-container-low dark:hover:bg-white/[0.06] flex items-center justify-between text-xs text-on-surface transition-colors cursor-pointer text-left"
                  >
                    <span className="font-medium">{preset.label}</span>
                    <span className="text-[10px] font-mono text-outline">{preset.hint}</span>
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setShowNewMenu(false);
                  onCreateCustom(
                    Math.max(64, Math.min(8000, Number(customW) || 1600)),
                    Math.max(64, Math.min(8000, Number(customH) || 1000)),
                    transparentBg
                  );
                }}
                className="mt-2 pt-2.5 border-t border-outline-variant/20 dark:border-white/[0.08] px-1.5 pb-1 space-y-2"
              >
                <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                  <span className="font-medium">Custom size (px)</span>
                  <button
                    type="button"
                    onClick={() => setTransparentBg((v) => !v)}
                    className={`px-2 py-0.5 rounded-full text-[10px] border cursor-pointer transition-colors ${
                      transparentBg
                        ? 'bg-fuchsia-50/85 dark:bg-fuchsia-950/45 border-fuchsia-200/70 dark:border-fuchsia-800/50 text-fuchsia-700 dark:text-fuchsia-200'
                        : 'bg-surface-container-low dark:bg-surface-container-high border-outline-variant/25 text-outline'
                    }`}
                  >
                    {transparentBg ? 'Transparent' : 'White bg'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={64}
                    max={8000}
                    value={customW}
                    onChange={(e) => setCustomW(Number(e.target.value))}
                    className="w-20 h-7 px-2 rounded-lg bg-surface-container-low dark:bg-surface-container-lowest border border-outline-variant/25 text-xs font-mono text-on-surface text-right focus:outline-none"
                  />
                  <span className="text-xs text-outline">×</span>
                  <input
                    type="number"
                    min={64}
                    max={8000}
                    value={customH}
                    onChange={(e) => setCustomH(Number(e.target.value))}
                    className="w-20 h-7 px-2 rounded-lg bg-surface-container-low dark:bg-surface-container-lowest border border-outline-variant/25 text-xs font-mono text-on-surface text-right focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="ml-auto h-7 px-3 rounded-lg bg-fuchsia-50/90 dark:bg-fuchsia-950/45 hover:bg-fuchsia-100/80 text-fuchsia-800 dark:text-fuchsia-200 border border-fuchsia-200/70 dark:border-fuchsia-800/50 text-[11px] font-medium cursor-pointer"
                  >
                    Create
                  </button>
                </div>
              </form>

              <button
                type="button"
                onClick={() => {
                  setShowNewMenu(false);
                  onCreateBlank();
                }}
                className="w-full mt-1 px-3 py-1.5 rounded-xl text-[11px] text-outline hover:text-on-surface hover:bg-surface-container-low dark:hover:bg-white/[0.05] text-center cursor-pointer transition-colors"
              >
                Quick Blank Canvas (1600 × 1000)
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
