import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { PageNumberOptions } from './PdfPageNumberTypes';
import { PDFDocumentProxy } from '../../pdfjsSetup';

interface PdfPageNumberPreviewProps {
  docProxy: PDFDocumentProxy | null;
  totalPages: number;
  options: PageNumberOptions;
}

/** Checks whether a 1-based page number receives numbering under the active scope. */
function isPageNumberActive(pageNum: number, options: PageNumberOptions): boolean {
  if (options.pagesScope === 'skip-first') return pageNum > 1;
  if (options.pagesScope === 'odd') return pageNum % 2 !== 0;
  if (options.pagesScope === 'even') return pageNum % 2 === 0;
  if (options.pagesScope === 'range') {
    const tokens = (options.customPages || '').split(',').map((s) => s.trim()).filter(Boolean);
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

/** Auto-fitting drafting-desk page preview showing live header/footer page numbers. */
export const PdfPageNumberPreview: React.FC<PdfPageNumberPreviewProps> = ({
  docProxy,
  totalPages,
  options,
}) => {
  const deskRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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
        console.warn(`[PageNumber] Error rendering preview page ${currentPage}:`, err);
      }
    };

    void renderPage();
    return () => {
      isCancelled = true;
    };
  }, [docProxy, currentPage]);

  const showNumber = isPageNumberActive(currentPage, options);
  const isTop = options.position.startsWith('top');
  const isRight = options.position.endsWith('right');
  const isCenter = options.position.endsWith('center');
  const previewMargin = Math.round(options.margin * pageSize.scale);

  const pageNum =
    (options.firstNumber ?? 1) +
    (options.pagesScope === 'skip-first' ? currentPage - 2 : currentPage - 1) +
    options.startOffset;

  const displayText = options.format
    .replace('{n}', `${pageNum}`)
    .replace('{total}', `${totalPages}`);

  const fontFam =
    options.fontFamily === 'times'
      ? 'serif'
      : options.fontFamily === 'courier'
      ? 'monospace'
      : 'sans-serif';

  return (
    <div
      ref={deskRef}
      className="flex-1 flex flex-col items-center justify-between px-6 py-5 overflow-hidden select-none bg-[#f6f8fb] dark:bg-[#1b1b1e]"
    >
      {/* Centered Live Paper Sheet */}
      <div className="flex-1 flex items-center justify-center w-full min-h-0">
        <div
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

          {!showNumber && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-lg bg-[#141416]/75 text-white text-[11px] font-medium pointer-events-none">
              Skipped on page {currentPage}
            </div>
          )}

          {showNumber && (
            <div
              className="pointer-events-none transition-all duration-150 select-none leading-none whitespace-nowrap"
              style={{
                position: 'absolute',
                top: isTop ? `${previewMargin}px` : undefined,
                bottom: !isTop ? `${previewMargin}px` : undefined,
                left: isCenter ? '50%' : isRight ? undefined : `${previewMargin}px`,
                right: isRight ? `${previewMargin}px` : undefined,
                transform: isCenter ? 'translateX(-50%)' : undefined,
                fontSize: `${options.fontSize * pageSize.scale}px`,
                fontFamily: fontFam,
                color: options.colorHex,
                fontWeight: 500,
              }}
            >
              {displayText}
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
            Preview updates live as you adjust settings
          </span>
        )}
      </div>
    </div>
  );
};
