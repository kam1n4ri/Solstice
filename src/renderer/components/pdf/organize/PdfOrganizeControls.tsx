import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Copy,
  Loader2,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { OrganizeCardSize } from './PdfOrganizeTypes';
import { cn } from '@/lib/utils';

interface PdfOrganizeControlsProps {
  cardSize: OrganizeCardSize;
  onCardSizeChange: (size: OrganizeCardSize) => void;
  selectedCount: number;
  totalPages: number;
  rotatedCount: number;
  pageDelta: number;
  canUndo: boolean;
  isProcessing: boolean;
  saveAsCopy?: boolean;
  onUndo: () => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onBatchRotate: (delta: number) => void;
  onBatchDuplicate: () => void;
  onBatchDelete: () => void;
  onReverseOrder: () => void;
  onRotateAll: (delta: number) => void;
  onResetOrder: () => void;
  onAddFiles: () => void;
  onOrganize: () => void;
  onCancel: () => void;
}

/** Unified floating Organize toolbar with selection batch tools, transforms, and Apply CTA. */
export const PdfOrganizeControls: React.FC<PdfOrganizeControlsProps> = ({
  cardSize,
  onCardSizeChange,
  selectedCount,
  totalPages,
  rotatedCount,
  pageDelta,
  canUndo,
  isProcessing,
  saveAsCopy = true,
  onUndo,
  onSelectAll,
  onClearSelection,
  onBatchRotate,
  onBatchDuplicate,
  onBatchDelete,
  onReverseOrder,
  onRotateAll,
  onResetOrder,
  onAddFiles,
  onOrganize,
  onCancel,
}) => {
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSortMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsSortMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsSortMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isSortMenuOpen]);

  return (
    <div
      className="sticky top-4 z-30 w-full max-w-7xl mx-auto px-3 py-2 rounded-2xl bg-white/95 dark:bg-[#252529]/95 backdrop-blur-md border border-slate-900/[0.06] dark:border-transparent shadow-[0_8px_28px_-10px_rgba(15,23,42,0.10)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] flex flex-wrap items-center justify-between gap-3 select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Left: Selection Batch Strip or Page Summary + Add PDF */}
      <div className="flex items-center gap-2 min-w-0 flex-wrap">
        {selectedCount > 0 ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2 text-xs font-semibold text-on-surface">
              {selectedCount} selected
            </span>
            <button
              type="button"
              onClick={() => onBatchRotate(-90)}
              className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] text-xs font-medium text-on-surface hover:bg-slate-200/70 dark:hover:bg-[#3b3b44] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Left</span>
            </button>
            <button
              type="button"
              onClick={() => onBatchRotate(90)}
              className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] text-xs font-medium text-on-surface hover:bg-slate-200/70 dark:hover:bg-[#3b3b44] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Right</span>
            </button>
            <button
              type="button"
              onClick={onBatchDuplicate}
              className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] text-xs font-medium text-on-surface hover:bg-slate-200/70 dark:hover:bg-[#3b3b44] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              onClick={onBatchDelete}
              className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] text-xs font-medium text-rose-600/90 dark:text-rose-400 hover:bg-slate-200/70 dark:hover:bg-rose-500/15 inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              className="h-8 w-8 rounded-xl text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.05] flex items-center justify-center cursor-pointer"
              title="Clear selection (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 px-1.5 text-xs">
              <span className="font-semibold text-on-surface">
                {totalPages} {totalPages === 1 ? 'page' : 'pages'}
              </span>
              {(rotatedCount > 0 || pageDelta !== 0) && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  · {rotatedCount > 0 ? `${rotatedCount} rotated` : ''}
                  {rotatedCount > 0 && pageDelta !== 0 ? ' · ' : ''}
                  {pageDelta !== 0 ? `${Math.abs(pageDelta)} ${pageDelta > 0 ? 'added' : 'removed'}` : ''}
                </span>
              )}
            </div>

            {totalPages > 0 && (
              <button
                type="button"
                onClick={onSelectAll}
                className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
              >
                Select all
              </button>
            )}

            <button
              type="button"
              onClick={onAddFiles}
              className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Append pages from another PDF"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add PDF</span>
            </button>
          </>
        )}
      </div>

      {/* Right: Undo, Size, Transforms, Cancel & Apply */}
      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          className="h-8 px-2.5 rounded-xl text-xs font-medium text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5 text-slate-500" />
          <span className="hidden sm:inline">Undo</span>
        </button>

        {/* S | M | L Density Toggle */}
        <div className="flex items-center p-0.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-[11px] font-medium">
          {(['small', 'medium', 'large'] as const).map((size) => (
            <button
              key={size}
              type="button"
              onClick={() => onCardSizeChange(size)}
              className={cn(
                'px-2 py-1 rounded-lg transition-all cursor-pointer uppercase',
                cardSize === size
                  ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                  : 'text-slate-400 hover:text-on-surface'
              )}
              title={`${size} cards`}
            >
              {size[0]}
            </button>
          ))}
        </div>

        {/* Transforms Dropdown */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setIsSortMenuOpen((prev) => !prev)}
            className="h-8 w-8 rounded-xl text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer"
            title="More page actions"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
          </button>

          {isSortMenuOpen && (
            <div className="absolute right-0 top-10 w-48 rounded-2xl bg-white/95 dark:bg-[#28282d]/95 backdrop-blur-xl border border-slate-900/[0.08] dark:border-transparent shadow-[0_18px_40px_-10px_rgba(15,23,42,0.2)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.56)] p-1.5 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs">
              {[
                { label: 'Reverse Order', Icon: ArrowUpDown, action: onReverseOrder },
                { label: 'Rotate All 90° CW', Icon: RotateCw, action: () => onRotateAll(90) },
                { label: 'Rotate All 90° CCW', Icon: RotateCcw, action: () => onRotateAll(-90) },
              ].map(({ label, Icon, action }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    action();
                    setIsSortMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] flex items-center gap-2 cursor-pointer font-medium"
                >
                  <Icon className="w-3.5 h-3.5 text-slate-400" />
                  <span>{label}</span>
                </button>
              ))}
              <div className="h-px bg-slate-900/[0.06] dark:bg-white/[0.08] my-1" />
              <button
                type="button"
                onClick={() => {
                  onResetOrder();
                  setIsSortMenuOpen(false);
                }}
                className="w-full text-left px-2.5 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50/75 dark:hover:bg-rose-950/35 flex items-center gap-2 cursor-pointer font-medium"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Reset to Original</span>
              </button>
            </div>
          )}
        </div>

        <div className="h-4 w-px bg-slate-900/[0.08] dark:bg-white/[0.08] mx-0.5" />

        <button
          type="button"
          disabled={isProcessing}
          onClick={onCancel}
          className="h-8 px-3 rounded-xl text-xs font-medium text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          Cancel
        </button>

        <button
          type="button"
          disabled={totalPages === 0 || isProcessing}
          onClick={onOrganize}
          className="h-8 px-3.5 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 active:scale-[0.98]"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <span>{saveAsCopy ? 'Apply & Open' : 'Apply Changes'}</span>
              <Check className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
