import React, { useEffect, useRef, useState } from 'react';
import { PDFPageProxy } from '../pdfjsSetup';

interface PdfThumbnailItemProps {
  pageNumber: number;
  getPage: (pageNumber: number) => Promise<PDFPageProxy>;
  isSelected: boolean;
  onSelect: (pageNumber: number) => void;
  previewWidth?: number;
}

const PdfThumbnailItemComponent: React.FC<PdfThumbnailItemProps> = ({
  pageNumber,
  getPage,
  isSelected,
  onSelect,
  previewWidth,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isInView, setIsInView] = useState(false);
  const [isRendered, setIsRendered] = useState(false);

  // Lazy load thumbnail only when scrolled into view in the sidebar drawer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '100px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isInView || isRendered) return;

    let isCancelled = false;

    const renderThumbnail = async () => {
      try {
        const page = await getPage(pageNumber);
        if (isCancelled) return;

        // Render at scale 0.32 for crisp thumbnails across resize range
        const viewport = page.getViewport({ scale: 0.32 });
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        await page.render({
          canvasContext: ctx,
          viewport,
        }).promise;

        if (!isCancelled) {
          setIsRendered(true);
        }
      } catch (err) {
        console.warn(`Thumbnail render warning for page ${pageNumber}:`, err);
      }
    };

    renderThumbnail();

    return () => {
      isCancelled = true;
    };
  }, [isInView, isRendered, pageNumber, getPage]);

  return (
    <div
      ref={containerRef}
      data-thumb-page={pageNumber}
      onClick={() => onSelect(pageNumber)}
      className={`w-full px-2.5 py-2 rounded-2xl flex flex-col items-center cursor-pointer group transition-colors duration-150 ${
        isSelected
          ? 'bg-[#fcf7f9] dark:bg-[#31252a]'
          : 'hover:bg-[#f6f8fb] dark:hover:bg-white/[0.04]'
      }`}
    >
      <div
        style={{ width: previewWidth ? `${previewWidth}px` : undefined }}
        className={`rounded-xl transition-all duration-200 flex items-center justify-center overflow-hidden ${
          isSelected
            ? 'shadow-[0_6px_18px_-6px_rgba(15,23,42,0.18)] ring-1 ring-[#c26a85]/35 dark:ring-[#d88aa2]/45'
            : 'border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_4px_rgba(15,23,42,0.05)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.4)] group-hover:-translate-y-0.5'
        }`}
      >
        <div className="relative bg-white w-full flex items-center justify-center min-h-[84px]">
          <canvas
            ref={canvasRef}
            className="block max-w-full h-auto"
          />
          {!isRendered && (
            <div className="absolute inset-0 bg-[#f6f8fb] dark:bg-[#1e1e22] flex items-center justify-center text-[10px] text-slate-400 font-mono">
              {pageNumber}
            </div>
          )}
        </div>
      </div>

      <div className="mt-1.5 flex flex-col items-center gap-0.5">
        <span
          className={`text-[11px] font-mono leading-none transition-colors ${
            isSelected
              ? 'text-[#141416] dark:text-white font-semibold'
              : 'text-slate-400 dark:text-slate-500 group-hover:text-on-surface'
          }`}
        >
          {pageNumber}
        </span>
        <span
          className={`h-[2px] rounded-full transition-all duration-200 ${
            isSelected ? 'w-3 bg-[#c26a85]' : 'w-0 bg-transparent'
          }`}
        />
      </div>
    </div>
  );
};

export const PdfThumbnailItem = React.memo(PdfThumbnailItemComponent);
