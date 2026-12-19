import React, { useEffect, useRef, useState } from 'react';
import { pdfjsLib, PDFPageProxy } from './pdfjsSetup';
import { AnnotationTool, PdfAnnotation } from './annotations/PdfAnnotationTypes';
import { PdfAnnotationLayer } from './annotations/PdfAnnotationLayer';
import { PdfTextEditOverlay } from './annotations/PdfTextEditOverlay';
import { PdfFormFieldInfo } from '@shared/types';
import { PdfFormOverlay } from './forms/PdfFormOverlay';
import {
  PdfSearchHighlightState,
  applySearchHighlights,
  clearSearchHighlights,
} from './pdfSearchHighlight';

interface PdfPageRendererProps {
  pageNumber: number;
  getPage: (pageNumber: number) => Promise<PDFPageProxy>;
  scale: number;
  rotation: number;
  isVisible: boolean;
  defaultWidth?: number;
  defaultHeight?: number;
  annotations?: PdfAnnotation[];
  activeTool?: AnnotationTool;
  highlightColor?: string;
  penColor?: string;
  penWidth?: number;
  textColor?: string;
  textSize?: number;
  onAddAnnotation?: (annotation: PdfAnnotation) => void;
  onUpdateAnnotation?: (id: string, updater: (ann: PdfAnnotation) => PdfAnnotation) => void;
  onDeleteAnnotation?: (id: string) => void;
  onPageRendered?: (pageNumber: number) => void;
  searchHighlight?: PdfSearchHighlightState | null;
  pdfBytes?: Uint8Array;
  formFields?: PdfFormFieldInfo[];
  onUpdateFormField?: (id: string, patch: { value?: string; checked?: boolean }) => void;
  children?: React.ReactNode;
}

const PdfPageRendererComponent: React.FC<PdfPageRendererProps> = ({
  pageNumber,
  getPage,
  scale,
  rotation,
  isVisible,
  defaultWidth = 595.28,
  defaultHeight = 841.89,
  annotations,
  activeTool,
  highlightColor,
  penColor,
  penWidth,
  textColor,
  textSize,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onPageRendered,
  searchHighlight,
  pdfBytes,
  formFields,
  onUpdateFormField,
  children,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const renderTaskRef = useRef<any>(null);
  const pageProxyRef = useRef<PDFPageProxy | null>(null);

  const [baseDims, setBaseDims] = useState<{ width: number; height: number }>({
    width: defaultWidth,
    height: defaultHeight,
  });
  const [settledScale, setSettledScale] = useState<number>(scale);
  const [renderedScale, setRenderedScale] = useState<number>(scale);
  const [totalRotation, setTotalRotation] = useState<number>(rotation);
  const [isRendered, setIsRendered] = useState<boolean>(false);

  // Debounce heavy PDF.js re-renders during fast Ctrl+Wheel zoom; canvas CSS-scales smoothly until settled
  useEffect(() => {
    const timer = window.setTimeout(() => setSettledScale(scale), 90);
    return () => window.clearTimeout(timer);
  }, [scale]);

  // Free off-screen GPU textures & DOM text spans when page leaves the active virtualized window
  useEffect(() => {
    if (isVisible) return;
    if (renderTaskRef.current?.cancel) {
      try {
        renderTaskRef.current.cancel();
      } catch {}
    }
    if (textLayerRef.current) {
      textLayerRef.current.innerHTML = '';
    }
    if (canvasRef.current) {
      canvasRef.current.width = 0;
      canvasRef.current.height = 0;
    }
    pageProxyRef.current?.cleanup?.();
    setIsRendered(false);
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    let isCancelled = false;

    const renderPage = async () => {
      try {
        const page = await getPage(pageNumber);
        if (isCancelled) return;
        pageProxyRef.current = page;

        const nextTotalRotation = ((page.rotate || 0) + rotation) % 360;
        const unitVp = page.getViewport({ scale: 1, rotation: nextTotalRotation });
        setBaseDims({ width: unitVp.width, height: unitVp.height });
        setTotalRotation(nextTotalRotation);

        const viewport = page.getViewport({ scale: settledScale, rotation: nextTotalRotation });
        const dpr = window.devicePixelRatio || 1;

        // Render offscreen so the visible canvas stays crisp with zero white flicker while zooming
        const offscreen = document.createElement('canvas');
        offscreen.width = Math.max(1, Math.floor(viewport.width * dpr));
        offscreen.height = Math.max(1, Math.floor(viewport.height * dpr));
        const offCtx = offscreen.getContext('2d', { alpha: false });
        if (!offCtx) return;

        if (renderTaskRef.current?.cancel) {
          try {
            renderTaskRef.current.cancel();
          } catch {}
        }

        const transform = dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null;
        const renderTask = page.render({
          canvasContext: offCtx,
          viewport,
          transform: transform || undefined,
        });
        renderTaskRef.current = renderTask;

        await renderTask.promise;
        if (isCancelled) return;

        const targetCanvas = canvasRef.current;
        if (targetCanvas) {
          targetCanvas.width = offscreen.width;
          targetCanvas.height = offscreen.height;
          const targetCtx = targetCanvas.getContext('2d', { alpha: false });
          targetCtx?.drawImage(offscreen, 0, 0);
        }

        const textLayerContainer = textLayerRef.current;
        if (textLayerContainer) {
          textLayerContainer.innerHTML = '';
          textLayerContainer.style.width = `${Math.floor(viewport.width)}px`;
          textLayerContainer.style.height = `${Math.floor(viewport.height)}px`;
          textLayerContainer.style.setProperty('--scale-factor', `${viewport.scale}`);

          try {
            const textContent = await page.getTextContent();
            if (isCancelled) return;
            const textLayer = new (pdfjsLib as any).TextLayer({
              textContentSource: textContent,
              container: textLayerContainer,
              viewport,
            });
            await textLayer.render();
          } catch (textErr) {
            console.warn(`Text layer render warning on page ${pageNumber}:`, textErr);
          }
        }

        if (!isCancelled) {
          setRenderedScale(settledScale);
          setIsRendered(true);
          onPageRendered?.(pageNumber);
        }
      } catch (err) {
        const errorName =
          err instanceof Error
            ? err.name
            : typeof err === 'object' && err !== null && 'name' in err
            ? String((err as Record<string, unknown>).name)
            : '';
        if (errorName !== 'RenderingCancelledException' && !isCancelled) {
          console.error(`Page ${pageNumber} render failed:`, err);
        }
      }
    };

    void renderPage();

    return () => {
      isCancelled = true;
      if (renderTaskRef.current?.cancel) {
        try {
          renderTaskRef.current.cancel();
        } catch {}
      }
    };
  }, [pageNumber, getPage, settledScale, rotation, isVisible]);

  useEffect(() => {
    const container = textLayerRef.current;
    if (!container || !isRendered) return;

    if (!searchHighlight?.query) {
      clearSearchHighlights(container);
      return;
    }

    const activeMatchInPage =
      searchHighlight.activePageNumber === pageNumber ? searchHighlight.activeMatchInPage : null;
    applySearchHighlights(
      container,
      searchHighlight.query,
      searchHighlight.caseSensitive,
      activeMatchInPage
    );
  }, [isRendered, pageNumber, searchHighlight, settledScale, rotation]);

  const pageWidth = Math.floor(baseDims.width * scale);
  const pageHeight = Math.floor(baseDims.height * scale);
  const transientZoomRatio = renderedScale > 0 ? scale / renderedScale : 1;

  return (
    <div
      data-page-number={pageNumber}
      style={{ width: pageWidth, height: pageHeight }}
      className="pdf-print-page relative mx-auto my-5 bg-white rounded-xl shadow-[0_2px_12px_-3px_rgba(15,23,42,0.08),0_12px_32px_-12px_rgba(15,23,42,0.12)] border border-slate-900/[0.06] overflow-hidden group/page"
    >
      {/* 1. Canvas Layer (CSS scales seamlessly during live zoom; offscreen swap keeps zero flicker) */}
      <canvas ref={canvasRef} className="block w-full h-full rounded-xl" />

      {/* 2. Text Layer (scales synchronously with CSS during zoom until crisp TextLayer re-render) */}
      <div
        ref={textLayerRef}
        style={{
          transform: transientZoomRatio !== 1 ? `scale(${transientZoomRatio})` : undefined,
          transformOrigin: 'top left',
        }}
        className="textLayer absolute top-0 left-0 select-text overflow-hidden rounded-xl pointer-events-auto z-[5] no-print"
      />

      {/* 3. Annotation, Text-Edit & Markup Layer */}
      {onAddAnnotation && onUpdateAnnotation && onDeleteAnnotation && (
        <PdfTextEditOverlay
          pdfBytes={pdfBytes}
          pageNumber={pageNumber}
          pageWidth={pageWidth}
          pageHeight={pageHeight}
          scale={scale}
          totalRotation={totalRotation}
          isVisible={isVisible}
          activeTool={activeTool || 'select'}
          annotations={annotations || []}
          onAddAnnotation={onAddAnnotation}
          onUpdateAnnotation={onUpdateAnnotation}
          onDeleteAnnotation={onDeleteAnnotation}
        />
      )}
      {onAddAnnotation && onDeleteAnnotation && (
        <PdfAnnotationLayer
          pageNumber={pageNumber}
          pageWidth={pageWidth}
          pageHeight={pageHeight}
          scale={scale}
          rotation={rotation}
          annotations={annotations || []}
          activeTool={activeTool || 'select'}
          highlightColor={highlightColor || 'rgba(254, 240, 138, 0.55)'}
          penColor={penColor || '#141416'}
          penWidth={penWidth || 2.5}
          textColor={textColor || '#141416'}
          textSize={textSize || 14}
          onAddAnnotation={onAddAnnotation}
          onUpdateAnnotation={onUpdateAnnotation}
          onDeleteAnnotation={onDeleteAnnotation}
        />
      )}
      {formFields && formFields.length > 0 && onUpdateFormField && (
        <PdfFormOverlay
          fields={formFields}
          pageWidth={pageWidth}
          pageHeight={pageHeight}
          totalRotation={totalRotation}
          interactive={!activeTool || activeTool === 'select'}
          onUpdateField={onUpdateFormField}
        />
      )}
      {children}

      {/* 4. Subtle Page Number Hover Pill */}
      <div className="no-print absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#141416]/75 dark:bg-[#1c1d21]/90 backdrop-blur-sm text-white text-[10px] font-mono opacity-0 group-hover/page:opacity-100 transition-opacity pointer-events-none">
        {pageNumber}
      </div>

      {/* 5. Skeleton Placeholder (shown only when page hasn't rendered yet) */}
      {!isRendered && (
        <div className="absolute inset-0 bg-white flex items-center justify-center rounded-xl">
          <span className="text-xs text-slate-400 font-mono animate-pulse">
            Page {pageNumber}
          </span>
        </div>
      )}
    </div>
  );
};

export const PdfPageRenderer = React.memo(PdfPageRendererComponent);
