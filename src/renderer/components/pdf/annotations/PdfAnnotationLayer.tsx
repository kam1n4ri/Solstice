import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  AnnotationTool,
  PdfAnnotation,
  PdfPathAnnotation,
  PdfHighlightAnnotation,
} from './PdfAnnotationTypes';
import {
  baseToViewport,
  viewportToBase,
  rectBaseToViewport,
} from './pdfRotationGeometry';
import { PdfAnnotationSvg } from './PdfAnnotationSvg';

interface PdfAnnotationLayerProps {
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  rotation?: number;
  annotations: PdfAnnotation[];
  activeTool: AnnotationTool;
  highlightColor: string;
  penColor: string;
  penWidth: number;
  onAddAnnotation: (annotation: PdfAnnotation) => void;
  onDeleteAnnotation: (id: string) => void;
}

export const PdfAnnotationLayer: React.FC<PdfAnnotationLayerProps> = ({
  pageNumber,
  pageWidth,
  pageHeight,
  rotation = 0,
  annotations,
  activeTool,
  highlightColor,
  penColor,
  penWidth,
  onAddAnnotation,
  onDeleteAnnotation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // In-flight state stored in base (0 deg) page coordinates
  const [currentPoints, setCurrentPoints] = useState<{ xRatio: number; yRatio: number }[]>([]);
  const [highlightStart, setHighlightStart] = useState<{ xRatio: number; yRatio: number } | null>(null);
  const [highlightCurrent, setHighlightCurrent] = useState<{ xRatio: number; yRatio: number } | null>(null);
  const isDrawingRef = useRef(false);
  const isErasingRef = useRef(false);

  const currentPointsRef = useRef(currentPoints);
  currentPointsRef.current = currentPoints;
  const highlightStartRef = useRef(highlightStart);
  highlightStartRef.current = highlightStart;
  const highlightCurrentRef = useRef(highlightCurrent);
  highlightCurrentRef.current = highlightCurrent;

  const pageAnnotations = useMemo(() => {
    return annotations.filter((a) => a.pageNumber === pageNumber);
  }, [annotations, pageNumber]);

  // Fast SVG path generator mapping base (0 deg) ratios into current viewport orientation
  const pointsToSvgPath = (points: { xRatio: number; yRatio: number }[]) => {
    const len = points.length;
    if (len < 2) return '';
    const parts = new Array(len);
    for (let i = 0; i < len; i++) {
      const pt = baseToViewport(points[i].xRatio, points[i].yRatio, rotation);
      parts[i] = `${i === 0 ? 'M' : 'L'} ${pt.x * pageWidth} ${pt.y * pageHeight}`;
    }
    return parts.join(' ');
  };

  const commitDrawing = useCallback(() => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    const points = currentPointsRef.current;
    const hlStart = highlightStartRef.current;
    const hlEnd = highlightCurrentRef.current;

    if (activeTool === 'pen' && points.length >= 2) {
      const newPath: PdfPathAnnotation = {
        id: `pen-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
        type: 'pen',
        pageNumber,
        points,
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
          id: `hl-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          type: 'highlight',
          pageNumber,
          rect: { xRatio: minX, yRatio: minY, widthRatio: width, heightRatio: height },
          color: highlightColor,
        };
        onAddAnnotation(newHighlight);
      }
    }

    setCurrentPoints([]);
    setHighlightStart(null);
    setHighlightCurrent(null);
  }, [activeTool, pageNumber, penColor, penWidth, highlightColor, onAddAnnotation]);

  // Finish drawing or erasing even if mouse is released outside the page container
  useEffect(() => {
    const handleWindowMouseUp = () => {
      isErasingRef.current = false;
      if (isDrawingRef.current) {
        commitDrawing();
      }
    };
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('blur', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('blur', handleWindowMouseUp);
    };
  }, [commitDrawing]);

  const toBaseRatio = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || pageWidth <= 0 || pageHeight <= 0) return null;
    const vx = Math.max(0, Math.min(1, (e.clientX - rect.left) / pageWidth));
    const vy = Math.max(0, Math.min(1, (e.clientY - rect.top) / pageHeight));
    const base = viewportToBase(vx, vy, rotation);
    return { xRatio: base.x, yRatio: base.y };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeTool === 'select' || e.button !== 0) return;
    if (activeTool === 'eraser') {
      isErasingRef.current = true;
      return;
    }
    const pt = toBaseRatio(e);
    if (!pt) return;

    if (activeTool === 'pen') {
      isDrawingRef.current = true;
      setCurrentPoints([pt]);
    } else if (activeTool === 'highlight') {
      isDrawingRef.current = true;
      setHighlightStart(pt);
      setHighlightCurrent(pt);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawingRef.current) return;
    const pt = toBaseRatio(e);
    if (!pt) return;

    if (activeTool === 'pen') {
      setCurrentPoints((prev) => [...prev, pt]);
    } else if (activeTool === 'highlight') {
      setHighlightCurrent(pt);
    }
  };

  const handleMouseUp = () => {
    commitDrawing();
  };

  const isInteractive = activeTool !== 'select';
  const isEraser = activeTool === 'eraser';

  const handleEraseDown = (e: React.MouseEvent, id: string) => {
    if (!isEraser || e.button !== 0) return;
    e.stopPropagation();
    isErasingRef.current = true;
    onDeleteAnnotation(id);
  };

  const handleEraseHover = (id: string) => {
    if (!isEraser || !isErasingRef.current) return;
    onDeleteAnnotation(id);
  };

  const previewHighlightRect =
    highlightStart && highlightCurrent
      ? rectBaseToViewport(
          {
            xRatio: Math.min(highlightStart.xRatio, highlightCurrent.xRatio),
            yRatio: Math.min(highlightStart.yRatio, highlightCurrent.yRatio),
            widthRatio: Math.abs(highlightCurrent.xRatio - highlightStart.xRatio),
            heightRatio: Math.abs(highlightCurrent.yRatio - highlightStart.yRatio),
          },
          rotation
        )
      : null;

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      style={{ width: `${pageWidth}px`, height: `${pageHeight}px` }}
      className={`absolute inset-0 z-10 ${
        isEraser
          ? 'cursor-cell pointer-events-auto'
          : isInteractive
          ? 'cursor-crosshair pointer-events-auto'
          : 'pointer-events-none'
      }`}
    >
      <PdfAnnotationSvg
        pageWidth={pageWidth}
        pageHeight={pageHeight}
        rotation={rotation}
        annotations={pageAnnotations}
        previewHighlightRect={previewHighlightRect}
        highlightColor={highlightColor}
        currentPoints={currentPoints}
        penColor={penColor}
        penWidth={penWidth}
        pointsToSvgPath={pointsToSvgPath}
        isEraser={isEraser}
        onEraseStart={handleEraseDown}
        onEraseHover={handleEraseHover}
      />
    </div>
  );
};
