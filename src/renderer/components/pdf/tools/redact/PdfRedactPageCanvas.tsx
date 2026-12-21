import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { PDFDocumentProxy } from '../../pdfjsSetup';
import { RedactMark } from './usePdfRedactState';

interface PdfRedactPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  marks: RedactMark[];
  previewColor: '#141416' | '#ffffff';
  onAddMark: (box: {
    pageNumber: number;
    xRatio: number;
    yRatio: number;
    widthRatio: number;
    heightRatio: number;
  }) => void;
  onRemoveMark: (id: string) => void;
}

/** Lazy-rendered page sheet where dragging creates permanent redaction rectangles. */
export const PdfRedactPageCanvas: React.FC<PdfRedactPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  marks,
  previewColor,
  onAddMark,
  onRemoveMark,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 2);
  const [dims, setDims] = useState<{ width: number; height: number }>({ width: 620, height: 877 });
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurr, setDragCurr] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setIsVisible(true);
      },
      { rootMargin: '300px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let renderTask: { cancel?: () => void; promise: Promise<void> } | null = null;

    void pdfDoc
      .getPage(pageNumber)
      .then(async (page) => {
        if (cancelled) return;
        const baseVp = page.getViewport({ scale: 1 });
        const targetW = Math.min(720, Math.max(500, baseVp.width * 1.1));
        const scale = targetW / baseVp.width;
        const vp = page.getViewport({ scale });
        setDims({ width: Math.floor(vp.width), height: Math.floor(vp.height) });

        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(vp.width * dpr);
        canvas.height = Math.floor(vp.height * dpr);
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, viewport: vp });
        await renderTask.promise;
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      try {
        renderTask?.cancel?.();
      } catch {}
    };
  }, [pdfDoc, pageNumber, isVisible]);

  const toRatio = (clientX: number, clientY: number) => {
    const el = wrapperRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (clientY - r.top) / r.height)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toRatio(e.clientX, e.clientY);
    setDragStart(pt);
    setDragCurr(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    setDragCurr(toRatio(e.clientX, e.clientY));
  };

  const finishDrag = () => {
    if (dragStart && dragCurr) {
      const xRatio = Math.min(dragStart.x, dragCurr.x);
      const yRatio = Math.min(dragStart.y, dragCurr.y);
      const widthRatio = Math.abs(dragCurr.x - dragStart.x);
      const heightRatio = Math.abs(dragCurr.y - dragStart.y);
      if (widthRatio >= 0.01 && heightRatio >= 0.008) {
        onAddMark({ pageNumber, xRatio, yRatio, widthRatio, heightRatio });
      }
    }
    setDragStart(null);
    setDragCurr(null);
  };

  const draftRect =
    dragStart && dragCurr
      ? {
          left: `${Math.min(dragStart.x, dragCurr.x) * 100}%`,
          top: `${Math.min(dragStart.y, dragCurr.y) * 100}%`,
          width: `${Math.abs(dragCurr.x - dragStart.x) * 100}%`,
          height: `${Math.abs(dragCurr.y - dragStart.y) * 100}%`,
        }
      : null;

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        ref={wrapperRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        style={{ width: dims.width, height: dims.height }}
        className="relative bg-white rounded-xl shadow-[0_2px_14px_-4px_rgba(15,23,42,0.10)] dark:shadow-[0_14px_38px_rgba(0,0,0,0.48)] border border-slate-900/[0.06] dark:border-transparent overflow-hidden cursor-crosshair select-none touch-none"
      >
        <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />

        {marks.map((m) => (
          <div
            key={m.id}
            style={{
              left: `${m.xRatio * 100}%`,
              top: `${m.yRatio * 100}%`,
              width: `${m.widthRatio * 100}%`,
              height: `${m.heightRatio * 100}%`,
              backgroundColor: m.colorHex === '#ffffff' ? 'rgba(255,255,255,0.92)' : 'rgba(20,20,22,0.88)',
            }}
            className="absolute group ring-1 ring-rose-400/75"
          >
            <button
              type="button"
              onClick={() => onRemoveMark(m.id)}
              title="Remove redaction mark"
              className="absolute top-1 right-1 w-5 h-5 rounded-lg bg-[#141416] text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}

        {draftRect && (
          <div
            style={{
              ...draftRect,
              backgroundColor: previewColor === '#ffffff' ? 'rgba(255,255,255,0.75)' : 'rgba(20,20,22,0.65)',
            }}
            className="absolute ring-1 ring-rose-500 pointer-events-none"
          />
        )}
      </div>
      <span className="text-[11px] text-slate-400 font-medium">Page {pageNumber}</span>
    </div>
  );
};
