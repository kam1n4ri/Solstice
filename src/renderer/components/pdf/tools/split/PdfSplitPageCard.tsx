import React, { useEffect, useRef, useState } from 'react';
import { Check, FileText, Scissors } from 'lucide-react';
import { SplitMode } from './PdfSplitTypes';
import { PDFDocumentProxy } from '../../pdfjsSetup';
import { cn } from '@/lib/utils';

interface PdfSplitPageCardProps {
  pageIndex: number;
  docProxy: PDFDocumentProxy | null;
  mode: SplitMode;
  partNumber?: number;
  isSelected?: boolean;
  isLastPage?: boolean;
  isCutAfter?: boolean;
  onCardClick?: () => void;
  onToggleCutAfter?: () => void;
}

/** Crisp monochrome paper sheet card for Split PDF (zero rainbow badges). */
export const PdfSplitPageCard: React.FC<PdfSplitPageCardProps> = ({
  pageIndex,
  docProxy,
  mode,
  partNumber,
  isSelected = false,
  isLastPage = false,
  isCutAfter = false,
  onCardClick,
  onToggleCutAfter,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isRendered, setIsRendered] = useState(false);
  const pageNumber = pageIndex + 1;

  useEffect(() => {
    setIsRendered(false);
  }, [docProxy, pageNumber]);

  useEffect(() => {
    if (!docProxy || isRendered) return;
    let isCancelled = false;

    const renderThumbnail = async () => {
      try {
        const pdfPage = await docProxy.getPage(pageNumber);
        if (isCancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = pdfPage.getViewport({ scale: 0.34 * dpr });
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        await pdfPage.render({
          canvasContext: ctx,
          viewport,
        }).promise;

        if (!isCancelled) setIsRendered(true);
      } catch (err) {
        console.warn(`[Split] Error rendering page ${pageNumber}:`, err);
      }
    };

    renderThumbnail();
    return () => {
      isCancelled = true;
    };
  }, [docProxy, pageNumber, isRendered]);

  const showSelection = mode === 'custom';

  return (
    <div
      onClick={onCardClick}
      className={cn(
        'group relative w-36 sm:w-40 flex flex-col items-center select-none transition-all duration-150',
        onCardClick && 'cursor-pointer'
      )}
    >
      {/* Crisp Sheet */}
      <div
        className={cn(
          'relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-white dark:bg-[#252529] transition-all duration-200 flex items-center justify-center',
          showSelection && isSelected
            ? 'ring-2 ring-[#141416] dark:ring-white/85 shadow-[0_12px_26px_-10px_rgba(15,23,42,0.18)]'
            : 'border border-slate-900/[0.07] dark:border-transparent shadow-[0_2px_10px_-3px_rgba(15,23,42,0.08)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.42)] group-hover:-translate-y-0.5 group-hover:shadow-[0_10px_24px_-10px_rgba(15,23,42,0.14)]'
        )}
      >
        <canvas
          ref={canvasRef}
          draggable={false}
          className={cn(
            'w-full h-full object-contain bg-white transition-opacity duration-200 dark:brightness-[0.94]',
            isRendered ? 'opacity-100' : 'opacity-0'
          )}
        />
        {!isRendered && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 dark:text-slate-600">
            <FileText className="w-5 h-5" />
          </div>
        )}

        {/* Top-left context tag: Part start or Selection dot */}
        {showSelection ? (
          <div
            className={cn(
              'absolute top-2 left-2 w-5 h-5 rounded-full flex items-center justify-center transition-all shadow-xs',
              isSelected
                ? 'bg-[#141416] text-white opacity-100'
                : 'bg-white/95 dark:bg-[#2e2e34] border border-slate-900/[0.15] dark:border-transparent text-transparent opacity-0 group-hover:opacity-100'
            )}
          >
            <Check className="w-3 h-3 stroke-[2.4]" />
          </div>
        ) : mode === 'cuts' && partNumber ? (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-slate-900/[0.06] dark:bg-[#141416]/75 backdrop-blur-xs text-[10px] font-medium text-[#141416] dark:text-[#f4f4f6]">
            Part {partNumber}
          </span>
        ) : mode === 'every-page' ? (
          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-slate-900/[0.06] dark:bg-white/[0.12] backdrop-blur-xs text-[10px] font-medium text-slate-500 dark:text-slate-300">
            Solo
          </span>
        ) : null}

        {/* Quick Cut toggle button for trackpads in Visual Cuts mode */}
        {mode === 'cuts' && !isLastPage && onToggleCutAfter && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCutAfter();
            }}
            className={cn(
              'absolute bottom-2 right-2 h-7 px-2 rounded-lg text-[10px] font-medium inline-flex items-center gap-1 transition-all cursor-pointer shadow-xs',
              isCutAfter
                ? 'bg-[#141416] dark:bg-white text-white dark:text-[#141416] opacity-100'
                : 'bg-white/95 dark:bg-[#28282d]/95 text-slate-600 dark:text-[#d4d4dc] border border-slate-900/[0.08] dark:border-transparent opacity-0 group-hover:opacity-100 hover:text-on-surface'
            )}
            title={isCutAfter ? `Remove cut after Page ${pageNumber}` : `Cut after Page ${pageNumber}`}
          >
            <Scissors className="w-3 h-3" />
            <span>{isCutAfter ? 'Cut' : 'Split'}</span>
          </button>
        )}
      </div>

      {/* Page Number Footer */}
      <span className="mt-2 text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
        Page {pageNumber}
      </span>
    </div>
  );
};
