import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Move } from 'lucide-react';
import { WatermarkOptions } from './PdfWatermarkTypes';
import { PDFDocumentProxy } from '../../pdfjsSetup';
import { useWatermarkDrag } from './useWatermarkDrag';

interface PdfWatermarkPreviewProps {
  docProxy: PDFDocumentProxy | null;
  totalPages: number;
  options: WatermarkOptions;
  onChangePosition?: (xPercent: number, yPercent: number) => void;
}

/** Checks whether a 1-based page number receives the watermark under the current scope. */
function pageMatchesScope(
  pageNum: number,
  scope: WatermarkOptions['pagesScope'],
  customPages: string
): boolean {
  if (scope === 'odd') return pageNum % 2 !== 0;
  if (scope === 'even') return pageNum % 2 === 0;
  if (scope === 'range') {
    const tokens = (customPages || '').split(',').map((s) => s.trim()).filter(Boolean);
    for (const token of tokens) {
      if (token.includes('-')) {
        const [startStr, endStr] = token.split('-');
        const start = parseInt(startStr, 10);
        const end = parseInt(endStr, 10);
        if (!isNaN(start) && !isNaN(end) && pageNum >= start && pageNum <= end) return true;
      } else if (parseInt(token, 10) === pageNum) {
        return true;
      }
    }
    return false;
  }
  return true;
}

/** Interactive drafting-desk page canvas with live draggable watermark and snap guides. */
export const PdfWatermarkPreview: React.FC<PdfWatermarkPreviewProps> = ({
  docProxy,
  totalPages,
  options,
  onChangePosition,
}) => {
  const deskRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [isRendered, setIsRendered] = useState(false);
  const [pageSize, setPageSize] = useState<{ width: number; height: number; scale: number }>({
    width: 440,
    height: 600,
    scale: 0.75,
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [docProxy]);

  const { isDragging, activeGuides, handlePointerDown } = useWatermarkDrag({
    options,
    onChangePosition: onChangePosition || (() => {}),
    containerRef: cardRef,
  });

  useEffect(() => {
    if (!docProxy) return;
    let isCancelled = false;

    const renderPage = async () => {
      try {
        const page = await docProxy.getPage(currentPage);
        if (isCancelled) return;

        const deskEl = deskRef.current;
        const maxW = Math.max(320, (deskEl?.clientWidth || 720) - 96);
        const maxH = Math.max(380, (deskEl?.clientHeight || 660) - 110);
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(maxW / baseViewport.width, maxH / baseViewport.height, 1.35);

        const viewport = page.getViewport({ scale: fitScale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        setPageSize({ width: viewport.width, height: viewport.height, scale: fitScale });

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(dpr, dpr);
        await page.render({ canvasContext: ctx, viewport }).promise;
        page.cleanup();

        if (!isCancelled) setIsRendered(true);
      } catch (err) {
        console.warn(`[Watermark] Error rendering preview page ${currentPage}:`, err);
      }
    };

    void renderPage();
    return () => {
      isCancelled = true;
    };
  }, [docProxy, currentPage]);

  const showWatermark = pageMatchesScope(currentPage, options.pagesScope, options.customPages);
  const hasContent =
    options.type === 'text' ? Boolean(options.text.trim()) : Boolean(options.imageDataUrl);

  return (
    <div
      ref={deskRef}
      className="flex-1 flex flex-col items-center justify-between px-6 py-5 overflow-hidden select-none bg-[#f6f8fb] dark:bg-[#1b1b1e]"
    >
      {/* Centered Live Paper Sheet */}
      <div className="flex-1 flex items-center justify-center w-full min-h-0">
        <div
          ref={cardRef}
          className="relative bg-white rounded-xl shadow-[0_2px_12px_-3px_rgba(15,23,42,0.08),0_14px_34px_-12px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.48)] border border-slate-900/[0.06] dark:border-transparent overflow-hidden flex items-center justify-center"
          style={{ width: pageSize.width, height: pageSize.height }}
        >
          <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />

          {!isRendered && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 pointer-events-none">
              <FileText className="w-7 h-7 animate-pulse" />
              <span className="text-xs font-mono mt-1.5">Page {currentPage}</span>
            </div>
          )}

          {/* Monochrome Center / Margin Autosnap Guides */}
          {activeGuides?.vertical !== undefined && (
            <div
              className="absolute top-0 bottom-0 w-px border-l border-dashed border-[#141416]/50 pointer-events-none z-20"
              style={{ left: `${activeGuides.vertical}%` }}
            />
          )}
          {activeGuides?.horizontal !== undefined && (
            <div
              className="absolute left-0 right-0 h-px border-t border-dashed border-[#141416]/50 pointer-events-none z-20"
              style={{ top: `${activeGuides.horizontal}%` }}
            />
          )}

          {/* Draggable Live Watermark Layer */}
          {showWatermark && hasContent && (
            <div
              onPointerDown={handlePointerDown}
              className={`absolute flex items-center justify-center select-none group z-10 rounded-lg transition-shadow duration-100 ${
                isDragging
                  ? 'cursor-grabbing ring-1 ring-[#141416]/40 bg-slate-900/[0.03]'
                  : 'cursor-grab hover:ring-1 hover:ring-[#141416]/25'
              }`}
              style={{
                left: `${options.xPercent}%`,
                top: `${options.yPercent}%`,
                transform: `translate(-50%, -50%) rotate(${options.rotation}deg)`,
                opacity: options.opacity,
              }}
              title="Drag anywhere on the page to position"
            >
              {options.type === 'text' ? (
                <span
                  className="font-bold whitespace-nowrap select-none font-sans px-2 py-0.5 leading-none"
                  style={{
                    fontSize: `${options.fontSize * pageSize.scale}px`,
                    color: options.colorHex,
                  }}
                >
                  {options.text}
                </span>
              ) : options.imageDataUrl ? (
                <img
                  src={options.imageDataUrl}
                  alt="Watermark"
                  draggable={false}
                  className="object-contain pointer-events-none rounded max-w-none"
                  style={{ width: `${pageSize.width * options.imageScale}px` }}
                />
              ) : null}

              <div className="absolute -top-3 -right-3 opacity-0 group-hover:opacity-100 bg-white border border-slate-900/[0.08] rounded-full p-1 shadow-xs text-slate-600 transition-opacity pointer-events-none">
                <Move className="w-2.5 h-2.5" />
              </div>
            </div>
          )}

          {!showWatermark && hasContent && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-[#141416]/75 text-white text-[11px] font-medium pointer-events-none">
              Skipped on page {currentPage}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Floating Page Stepper */}
      <div className="pt-3 shrink-0 flex items-center gap-3">
        {totalPages > 1 ? (
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/95 dark:bg-[#252529]/95 border border-slate-900/[0.06] dark:border-transparent shadow-[0_2px_10px_-3px_rgba(15,23,42,0.08)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.44)] text-xs text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 rounded-lg hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] disabled:opacity-25 transition-colors cursor-pointer"
              title="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1 font-medium">
              Page <span className="font-semibold text-on-surface">{currentPage}</span> of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1 rounded-lg hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] disabled:opacity-25 transition-colors cursor-pointer"
              title="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Drag the watermark on the page to position it
          </span>
        )}
      </div>
    </div>
  );
};
