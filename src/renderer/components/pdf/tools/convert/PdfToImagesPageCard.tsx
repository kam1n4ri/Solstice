import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { PDFDocumentProxy } from '../../pdfjsSetup';
import { cn } from '@/lib/utils';

interface PdfToImagesPageCardProps {
  pageNumber: number;
  docProxy: PDFDocumentProxy | null;
  isSelected: boolean;
  onToggle: (pageNumber: number) => void;
}

/** Lazy viewport-rendered paper page preview card with crisp monochrome selection. */
export const PdfToImagesPageCard: React.FC<PdfToImagesPageCardProps> = ({
  pageNumber,
  docProxy,
  isSelected,
  onToggle,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver !== 'function') {
      setIsNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!docProxy || !isNearViewport) return;
    let isCancelled = false;
    let createdUrl: string | null = null;

    const renderThumb = async () => {
      try {
        const page = await docProxy.getPage(pageNumber);
        if (isCancelled) return;

        const viewport = page.getViewport({ scale: 0.42 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        page.cleanup();

        if (isCancelled) return;
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', 0.84)
        );
        if (isCancelled) return;
        if (blob) {
          createdUrl = URL.createObjectURL(blob);
          setThumbnailUrl(createdUrl);
        }
      } catch {
        // Ignore single cancelled page preview
      }
    };

    void renderThumb();
    return () => {
      isCancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [docProxy, pageNumber, isNearViewport]);

  return (
    <div
      ref={cardRef}
      onClick={() => onToggle(pageNumber)}
      className={cn(
        'group flex flex-col items-center cursor-pointer select-none transition-opacity duration-150',
        isSelected ? 'opacity-100' : 'opacity-50 hover:opacity-80'
      )}
    >
      <div
        className={cn(
          'relative w-full aspect-[3/4] rounded-xl bg-white dark:bg-[#252529] overflow-hidden flex items-center justify-center transition-all duration-200 active:scale-[0.988]',
          isSelected
            ? 'ring-2 ring-[#141416] dark:ring-white/85 shadow-[0_10px_24px_-10px_rgba(15,23,42,0.18)]'
            : 'border border-slate-900/[0.07] dark:border-transparent shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.4)] group-hover:-translate-y-0.5'
        )}
      >
        <div
          className={cn(
            'absolute top-2.5 left-2.5 z-10 w-5 h-5 rounded-full flex items-center justify-center transition-all shadow-xs',
            isSelected
              ? 'bg-[#141416] text-white'
              : 'bg-white/95 dark:bg-[#2e2e34] border border-slate-900/[0.15] dark:border-transparent text-transparent'
          )}
        >
          <Check className="w-3 h-3 stroke-[2.4]" />
        </div>

        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={`Page ${pageNumber}`}
            draggable={false}
            decoding="async"
            className="w-full h-full object-contain bg-white"
          />
        ) : (
          <div className="w-full h-full p-4 flex flex-col justify-between animate-pulse">
            <div className="space-y-2">
              <div className="h-2 w-12 rounded-full bg-slate-200/70 dark:bg-white/10" />
              <div className="h-1.5 w-full rounded-full bg-slate-200/60 dark:bg-white/10" />
              <div className="h-1.5 w-4/5 rounded-full bg-slate-200/50 dark:bg-white/10" />
            </div>
            <span className="text-[11px] font-mono text-slate-300 self-end">{pageNumber}</span>
          </div>
        )}
      </div>

      <span className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
        Page {pageNumber}
      </span>
    </div>
  );
};
