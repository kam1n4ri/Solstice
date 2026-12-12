import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { AnnotationTool, PdfAnnotation, PdfTextAnnotation } from './PdfAnnotationTypes';
import { viewportToBase } from './pdfRotationGeometry';
import { PdfAnnotationSvg } from './PdfAnnotationSvg';
import { PdfTextOverlay } from './PdfTextOverlay';
import { useAnnotationDrawRaf } from './useAnnotationDrawRaf';

interface PdfAnnotationLayerProps {
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  scale?: number;
  rotation?: number;
  annotations: PdfAnnotation[];
  activeTool: AnnotationTool;
  highlightColor: string;
  penColor: string;
  penWidth: number;
  textColor?: string;
  textSize?: number;
  onAddAnnotation: (annotation: PdfAnnotation) => void;
  onUpdateAnnotation?: (id: string, updater: (ann: PdfAnnotation) => PdfAnnotation) => void;
  onDeleteAnnotation: (id: string) => void;
}

/** Interactive vector ink, highlight, and text annotation layer. */
export const PdfAnnotationLayer: React.FC<PdfAnnotationLayerProps> = ({
  pageNumber,
  pageWidth,
  pageHeight,
  scale = 1,
  rotation = 0,
  annotations,
  activeTool,
  highlightColor,
  penColor,
  penWidth,
  textColor = '#141416',
  textSize = 14,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [textDraftPos, setTextDraftPos] = useState<{ xRatio: number; yRatio: number } | null>(null);
  const isErasingRef = useRef(false);

  const {
    livePathRef,
    liveHighlightRef,
    isDrawingRef,
    beginStroke,
    beginHighlight,
    updateDrawMove,
    commitDrawing,
  } = useAnnotationDrawRaf({
    pageNumber,
    pageWidth,
    pageHeight,
    rotation,
    activeTool,
    penColor,
    penWidth,
    highlightColor,
    onAddAnnotation,
  });

  const pageAnnotations = useMemo(
    () => annotations.filter((a) => a.pageNumber === pageNumber),
    [annotations, pageNumber]
  );

  const textAnnotations = useMemo(
    () => pageAnnotations.filter((a): a is PdfTextAnnotation => a.type === 'text'),
    [pageAnnotations]
  );

  useEffect(() => {
    if (activeTool !== 'text') setTextDraftPos(null);
  }, [activeTool]);

  useEffect(() => {
    const handleWindowMouseUp = () => {
      isErasingRef.current = false;
      if (isDrawingRef.current) commitDrawing();
    };
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('blur', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('blur', handleWindowMouseUp);
    };
  }, [isDrawingRef, commitDrawing]);

  const toBaseRatioFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || pageWidth <= 0 || pageHeight <= 0) return null;
      const vx = Math.max(0, Math.min(1, (clientX - rect.left) / pageWidth));
      const vy = Math.max(0, Math.min(1, (clientY - rect.top) / pageHeight));
      const base = viewportToBase(vx, vy, rotation);
      return { xRatio: base.x, yRatio: base.y };
    },
    [pageWidth, pageHeight, rotation]
  );

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeTool === 'select' || e.button !== 0) return;
    if (activeTool === 'eraser') {
      isErasingRef.current = true;
      return;
    }
    const pt = toBaseRatioFromClient(e.clientX, e.clientY);
    if (!pt) return;

    if (activeTool === 'text') setTextDraftPos(pt);
    else if (activeTool === 'pen') beginStroke(pt);
    else if (activeTool === 'highlight') beginHighlight(pt);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDrawingRef.current) return;
    const pt = toBaseRatioFromClient(e.clientX, e.clientY);
    if (pt) updateDrawMove(pt);
  };

  const isInteractive = activeTool !== 'select' && activeTool !== 'edit-text';
  const isEraser = activeTool === 'eraser';

  const handleEraseDown = useCallback(
    (e: React.MouseEvent, id: string) => {
      if (!isEraser || e.button !== 0) return;
      e.stopPropagation();
      isErasingRef.current = true;
      onDeleteAnnotation(id);
    },
    [isEraser, onDeleteAnnotation]
  );

  const handleEraseHover = useCallback(
    (id: string) => {
      if (!isEraser || !isErasingRef.current) return;
      onDeleteAnnotation(id);
    },
    [isEraser, onDeleteAnnotation]
  );

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={() => commitDrawing()}
      style={{ width: `${pageWidth}px`, height: `${pageHeight}px` }}
      className={`absolute inset-0 z-10 ${
        isEraser
          ? 'cursor-cell pointer-events-auto'
          : activeTool === 'text'
          ? 'cursor-text pointer-events-auto'
          : isInteractive
          ? 'cursor-crosshair pointer-events-auto'
          : 'pointer-events-none'
      }`}
    >
      <PdfAnnotationSvg
        pageWidth={pageWidth}
        pageHeight={pageHeight}
        scale={scale}
        rotation={rotation}
        annotations={pageAnnotations}
        highlightColor={highlightColor}
        penColor={penColor}
        penWidth={penWidth}
        isEraser={isEraser}
        livePathRef={livePathRef}
        liveHighlightRef={liveHighlightRef}
        onEraseStart={handleEraseDown}
        onEraseHover={handleEraseHover}
      />

      <PdfTextOverlay
        textAnnotations={textAnnotations}
        draftPos={textDraftPos}
        activeTool={activeTool}
        rotation={rotation}
        pageWidth={pageWidth}
        pageHeight={pageHeight}
        scale={scale}
        textColor={textColor}
        textSize={textSize}
        onCommitDraft={(text) => {
          if (!textDraftPos) return;
          onAddAnnotation({
            id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            type: 'text',
            pageNumber,
            xRatio: textDraftPos.xRatio,
            yRatio: textDraftPos.yRatio,
            text,
            fontSize: textSize,
            color: textColor,
          });
          setTextDraftPos(null);
        }}
        onCancelDraft={() => setTextDraftPos(null)}
        onUpdateNote={(id, patch) =>
          onUpdateAnnotation?.(id, (ann) => (ann.type === 'text' ? { ...ann, ...patch } : ann))
        }
        onDuplicateNote={(ann) =>
          onAddAnnotation({
            ...ann,
            id: `txt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            xRatio: Math.min(0.9, ann.xRatio + 0.025),
            yRatio: Math.min(0.92, ann.yRatio + 0.025),
          })
        }
        onDeleteAnnotation={onDeleteAnnotation}
      />
    </div>
  );
};
