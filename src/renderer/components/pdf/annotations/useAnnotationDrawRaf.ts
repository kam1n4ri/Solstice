import { useCallback, useEffect, useRef } from 'react';
import {
  AnnotationTool,
  PdfAnnotation,
  PdfHighlightAnnotation,
  PdfPathAnnotation,
} from './PdfAnnotationTypes';
import { rectBaseToViewport } from './pdfRotationGeometry';
import { pointsToSmoothSvgPath } from './PdfAnnotationSvg';

interface UseAnnotationDrawRafOptions {
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  rotation: number;
  activeTool: AnnotationTool;
  penColor: string;
  penWidth: number;
  highlightColor: string;
  onAddAnnotation: (annotation: PdfAnnotation) => void;
}

/** Handles zero-re-render RAF live pen & highlight stroke drawing on a PDF page. */
export function useAnnotationDrawRaf({
  pageNumber,
  pageWidth,
  pageHeight,
  rotation,
  activeTool,
  penColor,
  penWidth,
  highlightColor,
  onAddAnnotation,
}: UseAnnotationDrawRafOptions) {
  const livePathRef = useRef<SVGPathElement>(null);
  const liveHighlightRef = useRef<SVGRectElement>(null);
  const rafIdRef = useRef<number | null>(null);
  const activePointsRef = useRef<{ xRatio: number; yRatio: number }[]>([]);
  const hlStartRef = useRef<{ xRatio: number; yRatio: number } | null>(null);
  const hlCurrentRef = useRef<{ xRatio: number; yRatio: number } | null>(null);
  const isDrawingRef = useRef(false);

  const flushLiveDom = useCallback(() => {
    rafIdRef.current = null;
    if (livePathRef.current) {
      livePathRef.current.setAttribute(
        'd',
        pointsToSmoothSvgPath(activePointsRef.current, pageWidth, pageHeight, rotation)
      );
    }
    if (liveHighlightRef.current) {
      const s = hlStartRef.current;
      const c = hlCurrentRef.current;
      if (s && c) {
        const vp = rectBaseToViewport(
          {
            xRatio: Math.min(s.xRatio, c.xRatio),
            yRatio: Math.min(s.yRatio, c.yRatio),
            widthRatio: Math.abs(c.xRatio - s.xRatio),
            heightRatio: Math.abs(c.yRatio - s.yRatio),
          },
          rotation
        );
        liveHighlightRef.current.setAttribute('x', String(vp.xRatio * pageWidth));
        liveHighlightRef.current.setAttribute('y', String(vp.yRatio * pageHeight));
        liveHighlightRef.current.setAttribute('width', String(vp.widthRatio * pageWidth));
        liveHighlightRef.current.setAttribute('height', String(vp.heightRatio * pageHeight));
        liveHighlightRef.current.setAttribute('visibility', 'visible');
      } else {
        liveHighlightRef.current.setAttribute('visibility', 'hidden');
      }
    }
  }, [pageWidth, pageHeight, rotation]);

  const scheduleLiveDom = useCallback(() => {
    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(flushLiveDom);
    }
  }, [flushLiveDom]);

  const commitDrawing = useCallback(() => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    const points = activePointsRef.current;
    const hlStart = hlStartRef.current;
    const hlEnd = hlCurrentRef.current;

    if (activeTool === 'pen' && points.length >= 2) {
      const newPath: PdfPathAnnotation = {
        id: `pen-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        type: 'pen',
        pageNumber,
        points: points.slice(),
        color: penColor,
        width: penWidth,
      };
      onAddAnnotation(newPath);
    } else if (activeTool === 'highlight' && hlStart && hlEnd) {
      const minX = Math.min(hlStart.xRatio, hlEnd.xRatio);
      const minY = Math.min(hlStart.yRatio, hlEnd.yRatio);
      const width = Math.abs(hlEnd.xRatio - hlStart.xRatio);
      const height = Math.abs(hlEnd.yRatio - hlStart.yRatio);

      if (width > 0.01 && height > 0.005) {
        const newHighlight: PdfHighlightAnnotation = {
          id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          type: 'highlight',
          pageNumber,
          rect: { xRatio: minX, yRatio: minY, widthRatio: width, heightRatio: height },
          color: highlightColor,
        };
        onAddAnnotation(newHighlight);
      }
    }

    activePointsRef.current = [];
    hlStartRef.current = null;
    hlCurrentRef.current = null;
    livePathRef.current?.setAttribute('d', '');
    liveHighlightRef.current?.setAttribute('visibility', 'hidden');
  }, [activeTool, pageNumber, penColor, penWidth, highlightColor, onAddAnnotation]);

  useEffect(() => () => {
    if (rafIdRef.current !== null) cancelAnimationFrame(rafIdRef.current);
  }, []);

  const beginStroke = (pt: { xRatio: number; yRatio: number }) => {
    isDrawingRef.current = true;
    activePointsRef.current = [pt];
    scheduleLiveDom();
  };

  const beginHighlight = (pt: { xRatio: number; yRatio: number }) => {
    isDrawingRef.current = true;
    hlStartRef.current = pt;
    hlCurrentRef.current = pt;
    scheduleLiveDom();
  };

  const updateDrawMove = (pt: { xRatio: number; yRatio: number }) => {
    if (!isDrawingRef.current) return;
    if (activeTool === 'pen') {
      const pts = activePointsRef.current;
      const last = pts[pts.length - 1];
      if (last) {
        const dx = (pt.xRatio - last.xRatio) * pageWidth;
        const dy = (pt.yRatio - last.yRatio) * pageHeight;
        if (dx * dx + dy * dy < 6.25) return;
      }
      pts.push(pt);
      scheduleLiveDom();
    } else if (activeTool === 'highlight') {
      hlCurrentRef.current = pt;
      scheduleLiveDom();
    }
  };

  return {
    livePathRef,
    liveHighlightRef,
    isDrawingRef,
    beginStroke,
    beginHighlight,
    updateDrawMove,
    commitDrawing,
  };
}
