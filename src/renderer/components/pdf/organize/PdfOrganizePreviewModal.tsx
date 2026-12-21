import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, RotateCw, Trash2, X } from 'lucide-react';
import { OrganizePage } from './PdfOrganizeTypes';
import { PDFDocumentProxy } from '../pdfjsSetup';

interface PdfOrganizePreviewModalProps {
  pages: OrganizePage[];
  activeIndex: number | null;
  docProxies: Map<string, PDFDocumentProxy | null>;
  onClose: () => void;
  onChangeIndex: (index: number) => void;
  onRotate: (index: number, delta: number) => void;
  onDelete: (index: number) => void;
}

/** High-resolution single-page inspection modal for Organize Pages. */
export const PdfOrganizePreviewModal: React.FC<PdfOrganizePreviewModalProps> = ({
  pages,
  activeIndex,
  docProxies,
  onClose,
  onChangeIndex,
  onRotate,
  onDelete,
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const page = activeIndex !== null ? pages[activeIndex] : null;
  const docProxy = page ? docProxies.get(page.fileId) || null : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft' && activeIndex > 0) onChangeIndex(activeIndex - 1);
      else if (e.key === 'ArrowRight' && activeIndex < pages.length - 1) onChangeIndex(activeIndex + 1);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeIndex, pages.length, onClose, onChangeIndex]);

  useEffect(() => {
    if (!page || !docProxy) {
      setImageUrl(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const pdfPage = await docProxy.getPage(page.originalPageIndex + 1);
        if (cancelled) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(2.2, 820 / Math.max(1, base.width));
        const viewport = pdfPage.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;
        if (!cancelled) setImageUrl(canvas.toDataURL('image/png'));
      } catch {
        if (!cancelled) setImageUrl(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [page, docProxy]);

  if (activeIndex === null || !page) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 dark:bg-black/65 backdrop-blur-xs flex flex-col items-center justify-center p-6 animate-in fade-in duration-150 select-none"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="w-full max-w-3xl mb-3 px-4 py-2.5 rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-outline-variant/25 dark:border-transparent shadow-lg dark:shadow-[0_14px_36px_rgba(0,0,0,0.55)] flex items-center justify-between gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-on-surface">
            Page {activeIndex + 1} of {pages.length}
          </span>
          {page.rotation > 0 && (
            <span className="text-[11px] text-slate-400">· {page.rotation}°</span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onRotate(activeIndex, -90)}
            className="h-8 px-2.5 rounded-xl text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Left</span>
          </button>
          <button
            type="button"
            onClick={() => onRotate(activeIndex, 90)}
            className="h-8 px-2.5 rounded-xl text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Right</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onDelete(activeIndex);
              if (pages.length <= 1) onClose();
              else if (activeIndex >= pages.length - 1) onChangeIndex(pages.length - 2);
            }}
            className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-1 h-8 w-8 rounded-xl text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-center cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sheet Stage */}
      <div
        className="relative flex-1 w-full max-w-4xl flex items-center justify-center min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={activeIndex === 0}
          onClick={() => onChangeIndex(activeIndex - 1)}
          className="h-10 w-10 rounded-xl bg-white dark:bg-[#28282d] border border-slate-900/[0.08] dark:border-transparent shadow-[0_4px_16px_rgba(15,23,42,0.08)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.45)] flex items-center justify-center text-on-surface disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-[#35353d] transition-colors cursor-pointer mr-4 shrink-0"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="h-full max-h-[75vh] flex items-center justify-center overflow-hidden">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={`Page ${activeIndex + 1}`}
              style={{ transform: `rotate(${page.rotation}deg)` }}
              className="max-h-[72vh] max-w-full rounded-xl bg-white shadow-[0_18px_50px_rgba(15,23,42,0.22)] object-contain transition-transform duration-200"
            />
          ) : (
            <div className="w-64 h-80 rounded-xl bg-white dark:bg-[#252529] flex items-center justify-center text-xs text-slate-400">
              Rendering page...
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={activeIndex >= pages.length - 1}
          onClick={() => onChangeIndex(activeIndex + 1)}
          className="h-10 w-10 rounded-xl bg-white dark:bg-[#28282d] border border-slate-900/[0.08] dark:border-transparent shadow-[0_4px_16px_rgba(15,23,42,0.08)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.45)] flex items-center justify-center text-on-surface disabled:opacity-30 hover:bg-slate-50 dark:hover:bg-[#35353d] transition-colors cursor-pointer ml-4 shrink-0"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
