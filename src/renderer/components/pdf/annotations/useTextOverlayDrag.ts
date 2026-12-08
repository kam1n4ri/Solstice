import { useEffect, useRef, useState } from 'react';
import { viewportToBase } from './pdfRotationGeometry';
import { PdfTextAnnotation } from './PdfAnnotationTypes';

interface UseTextOverlayDragOptions {
  containerRef: React.RefObject<HTMLDivElement | null>;
  pageWidth: number;
  pageHeight: number;
  rotation: number;
  onUpdateNote: (id: string, patch: Partial<Omit<PdfTextAnnotation, 'id' | 'type' | 'pageNumber'>>) => void;
}

/** Handles 60fps pointer-offset dragging and horizontal width resizing for PDF text notes. */
export function useTextOverlayDrag({
  containerRef,
  pageWidth,
  pageHeight,
  rotation,
  onUpdateNote,
}: UseTextOverlayDragOptions) {
  const [liveDrag, setLiveDrag] = useState<{ id: string; vpX: number; vpY: number } | null>(null);
  const [liveWidth, setLiveWidth] = useState<{ id: string; widthRatio: number } | null>(null);

  const dragRef = useRef<{
    id: string;
    grabDx: number;
    grabDy: number;
    startX: number;
    startY: number;
    vpX: number;
    vpY: number;
    moved: boolean;
  } | null>(null);

  const resizeRef = useRef<{
    id: string;
    startX: number;
    startRatio: number;
    ratio: number;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (drag && pageWidth > 0 && pageHeight > 0) {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 2.5) {
          drag.moved = true;
        }
        if (drag.moved) {
          const vpX = Math.max(0.01, Math.min(0.94, (e.clientX - drag.grabDx - rect.left) / pageWidth));
          const vpY = Math.max(0.01, Math.min(0.95, (e.clientY - drag.grabDy - rect.top) / pageHeight));
          drag.vpX = vpX;
          drag.vpY = vpY;
          setLiveDrag({ id: drag.id, vpX, vpY });
        }
        return;
      }

      const res = resizeRef.current;
      if (res && pageWidth > 0) {
        const deltaRatio = (e.clientX - res.startX) / pageWidth;
        const nextRatio = Math.max(0.14, Math.min(0.9, res.startRatio + deltaRatio));
        res.ratio = nextRatio;
        setLiveWidth({ id: res.id, widthRatio: nextRatio });
      }
    };

    const onUp = () => {
      const drag = dragRef.current;
      if (drag) {
        dragRef.current = null;
        if (drag.moved) {
          const base = viewportToBase(drag.vpX, drag.vpY, rotation);
          onUpdateNote(drag.id, { xRatio: base.x, yRatio: base.y });
        }
        setLiveDrag(null);
      }

      const res = resizeRef.current;
      if (res) {
        resizeRef.current = null;
        onUpdateNote(res.id, { widthRatio: res.ratio });
        setLiveWidth(null);
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [containerRef, pageWidth, pageHeight, rotation, onUpdateNote]);

  const startDrag = (id: string, clientX: number, clientY: number, vpX: number, vpY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      id,
      grabDx: clientX - (rect.left + vpX * pageWidth),
      grabDy: clientY - (rect.top + vpY * pageHeight),
      startX: clientX,
      startY: clientY,
      vpX,
      vpY,
      moved: false,
    };
  };

  const startResize = (id: string, startX: number, startRatio: number) => {
    resizeRef.current = { id, startX, startRatio, ratio: startRatio };
  };

  return { liveDrag, liveWidth, startDrag, startResize };
}
