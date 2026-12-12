import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnnotationTool,
  PdfAnnotation,
  PdfTextEditAnnotation,
} from './PdfAnnotationTypes';
import { rectBaseToViewport } from './pdfRotationGeometry';
import {
  inspectPdfPageText,
  type PdfEditableTextBlock,
} from '@/lib/pdf/pdfTextEditService';
import { PdfTextEditActiveBox } from './PdfTextEditActiveBox';
import {
  ActiveEditDraft,
  buildTextEditPayload,
  computeBaselineTopShiftPx,
  fontClassFor,
  isEditDraftUnchanged,
  mergeBlocksForSelection,
} from './pdfTextEditTypes';
import { cn } from '@/lib/utils';

interface PdfTextEditOverlayProps {
  pdfBytes?: Uint8Array;
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  scale: number;
  totalRotation: number;
  isVisible: boolean;
  activeTool: AnnotationTool;
  annotations: PdfAnnotation[];
  onAddAnnotation: (ann: PdfAnnotation) => void;
  onUpdateAnnotation: (id: string, updater: (ann: PdfAnnotation) => PdfAnnotation) => void;
  onDeleteAnnotation: (id: string) => void;
}

interface MarqueeBox {
  startX: number;
  startY: number;
  curX: number;
  curY: number;
}

/** Interactive overlay for editing paragraphs or drag-selected text blocks directly on a PDF page. */
export const PdfTextEditOverlay: React.FC<PdfTextEditOverlayProps> = ({
  pdfBytes,
  pageNumber,
  pageWidth,
  pageHeight,
  scale,
  totalRotation,
  isVisible,
  activeTool,
  annotations,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const suppressNextClickRef = useRef(false);
  const [detectedBlocks, setDetectedBlocks] = useState<PdfEditableTextBlock[]>([]);
  const [draft, setDraft] = useState<ActiveEditDraft | null>(null);
  const [marquee, setMarquee] = useState<MarqueeBox | null>(null);

  const pageEdits = useMemo(
    () =>
      annotations.filter(
        (a): a is PdfTextEditAnnotation => a.type === 'text-edit' && a.pageNumber === pageNumber
      ),
    [annotations, pageNumber]
  );

  const editsById = useMemo(() => {
    const map = new Map<string, PdfTextEditAnnotation>();
    for (const edit of pageEdits) map.set(edit.id, edit);
    return map;
  }, [pageEdits]);

  useEffect(() => {
    if (activeTool !== 'edit-text' || !isVisible || !pdfBytes?.length) return;
    let cancelled = false;
    inspectPdfPageText(pdfBytes, pageNumber)
      .then((blocks) => {
        if (!cancelled) setDetectedBlocks(blocks);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTool, isVisible, pdfBytes, pageNumber]);

  const commitDraft = (current: ActiveEditDraft | null) => {
    if (!current) return;
    if (isEditDraftUnchanged(current)) {
      if (current.isExistingAnnotation) onDeleteAnnotation(current.blockId);
      setDraft(null);
      return;
    }
    const payload = buildTextEditPayload(pageNumber, current);
    if (current.isExistingAnnotation) onUpdateAnnotation(current.blockId, () => payload);
    else onAddAnnotation(payload);
    setDraft(null);
  };

  useEffect(() => {
    if (activeTool !== 'edit-text' && draft) commitDraft(draft);
  }, [activeTool]);

  useEffect(() => {
    if (!draft) return;
    const onOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-text-edit-box]') || target?.closest('[data-text-edit-bar]')) return;
      commitDraft(draft);
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [draft]);

  const openEditorFromSource = (
    block: PdfEditableTextBlock,
    existing?: PdfTextEditAnnotation
  ) => {
    if (draft) commitDraft(draft);
    const active = existing || block;
    const lineRects =
      existing?.origLineRects?.length
        ? existing.origLineRects
        : block.lineRects?.length
          ? block.lineRects
          : [
              {
                xRatio: block.xRatio,
                yRatio: block.yRatio,
                widthRatio: block.widthRatio,
                heightRatio: block.heightRatio,
              },
            ];

    setDraft({
      blockId: block.id,
      origText: existing ? existing.origText : block.text,
      origXRatio: existing ? existing.origXRatio : block.xRatio,
      origYRatio: existing ? existing.origYRatio : block.yRatio,
      origWidthRatio: existing ? existing.origWidthRatio : block.widthRatio,
      origHeightRatio: existing ? existing.origHeightRatio : block.heightRatio,
      origLineRects: lineRects,
      xRatio: active.xRatio,
      yRatio: active.yRatio,
      widthRatio: active.widthRatio,
      heightRatio: active.heightRatio,
      baselineOffsetRatio: existing?.baselineOffsetRatio ?? block.baselineOffsetRatio ?? 0.84,
      lineHeightRatio: existing?.lineHeightRatio ?? block.lineHeightRatio ?? 1.24,
      newText: existing ? existing.newText : block.text,
      fontSize: active.fontSize,
      origFontSize: block.fontSize,
      fontFamily: active.fontFamily,
      origFontFamily: block.fontFamily,
      bold: active.bold,
      origBold: block.bold,
      italic: active.italic,
      origItalic: block.italic,
      color: active.color,
      originalColor: block.color,
      bgColor: active.bgColor,
      isExistingAnnotation: Boolean(existing),
    });
  };

  // Drag-select marquee across multiple text blocks to combine & edit as one unified block
  const handleContainerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeTool !== 'edit-text' || e.button !== 0) return;
    if ((e.target as HTMLElement)?.closest('[data-text-edit-box],[data-text-edit-bar]')) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const startX = e.clientX - rect.left;
    const startY = e.clientY - rect.top;
    let moved = false;

    const onMove = (ev: MouseEvent) => {
      const curX = Math.max(0, Math.min(pageWidth, ev.clientX - rect.left));
      const curY = Math.max(0, Math.min(pageHeight, ev.clientY - rect.top));
      if (!moved && Math.hypot(curX - startX, curY - startY) < 8) return;
      moved = true;
      setMarquee({ startX, startY, curX, curY });
    };

    const onUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      if (!moved) return;
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);

      const endX = Math.max(0, Math.min(pageWidth, ev.clientX - rect.left));
      const endY = Math.max(0, Math.min(pageHeight, ev.clientY - rect.top));
      const ml = Math.min(startX, endX);
      const mr = Math.max(startX, endX);
      const mt = Math.min(startY, endY);
      const mb = Math.max(startY, endY);
      setMarquee(null);

      const hitBlocks = detectedBlocks.filter((b) => {
        if (editsById.has(b.id)) return false;
        const vp = rectBaseToViewport(
          { xRatio: b.xRatio, yRatio: b.yRatio, widthRatio: b.widthRatio, heightRatio: b.heightRatio },
          totalRotation
        );
        const bl = vp.xRatio * pageWidth;
        const bt = vp.yRatio * pageHeight;
        const br = bl + vp.widthRatio * pageWidth;
        const bb = bt + vp.heightRatio * pageHeight;
        return bl < mr && br > ml && bt < mb && bb > mt;
      });

      if (hitBlocks.length === 1) {
        openEditorFromSource(hitBlocks[0]);
      } else if (hitBlocks.length > 1) {
        openEditorFromSource(mergeBlocksForSelection(hitBlocks, pageNumber));
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  if (pageWidth <= 0 || pageHeight <= 0) return null;
  if (activeTool !== 'edit-text' && pageEdits.length === 0) return null;

  const isEditMode = activeTool === 'edit-text';
  const isEraser = activeTool === 'eraser';
  const allowBoxPointer = isEditMode || isEraser;

  return (
    <div
      ref={containerRef}
      onMouseDown={handleContainerMouseDown}
      className={cn(
        'absolute inset-0 z-[15]',
        isEditMode ? 'pointer-events-auto select-none cursor-crosshair' : 'pointer-events-none'
      )}
    >
      {pageEdits.map((edit) => {
        if (draft?.blockId === edit.id) return null;
        const coverRects = edit.origLineRects?.length
          ? edit.origLineRects
          : [
              {
                xRatio: edit.origXRatio,
                yRatio: edit.origYRatio,
                widthRatio: edit.origWidthRatio,
                heightRatio: edit.origHeightRatio,
              },
            ];
        const targetVp = rectBaseToViewport(
          {
            xRatio: edit.xRatio,
            yRatio: edit.yRatio,
            widthRatio: edit.widthRatio,
            heightRatio: edit.heightRatio,
          },
          totalRotation
        );
        const lhRatio = edit.lineHeightRatio ?? 1.24;
        const baseShiftPx = computeBaselineTopShiftPx(
          edit.fontSize,
          scale,
          edit.baselineOffsetRatio ?? 0.84,
          lhRatio
        );

        const origBlock = detectedBlocks.find((b) => b.id === edit.id);
        const openExisting = () =>
          openEditorFromSource(
            origBlock || {
              id: edit.id,
              pageNumber,
              xRatio: edit.origXRatio,
              yRatio: edit.origYRatio,
              widthRatio: edit.origWidthRatio,
              heightRatio: edit.origHeightRatio,
              baselineOffsetRatio: edit.baselineOffsetRatio ?? 0.84,
              lineHeightRatio: lhRatio,
              lineRects: coverRects,
              text: edit.origText,
              fontSize: edit.fontSize,
              fontFamily: edit.fontFamily,
              bold: edit.bold,
              italic: edit.italic,
              color: edit.color,
              bgColor: edit.bgColor,
            },
            edit
          );

        const isCleared = edit.newText.trim().length === 0;
        const minHitHeightPx = isCleared
          ? Math.max(14, targetVp.heightRatio * pageHeight)
          : undefined;

        return (
          <React.Fragment key={edit.id}>
            {coverRects.map((r, i) => {
              const vp = rectBaseToViewport(r, totalRotation);
              return (
                <div
                  key={i}
                  aria-hidden="true"
                  style={{
                    left: `${vp.xRatio * pageWidth - 2.5}px`,
                    top: `${vp.yRatio * pageHeight - 2}px`,
                    width: `${vp.widthRatio * pageWidth + 5}px`,
                    height: `${vp.heightRatio * pageHeight + 4.5}px`,
                    backgroundColor: edit.bgColor || '#ffffff',
                  }}
                  className="absolute pointer-events-none rounded-[2px]"
                />
              );
            })}
            <div
              onClick={(e) => {
                if (isEraser) {
                  e.stopPropagation();
                  onDeleteAnnotation(edit.id);
                } else if (isEditMode) {
                  e.stopPropagation();
                  openExisting();
                }
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                openExisting();
              }}
              style={{
                left: `${targetVp.xRatio * pageWidth}px`,
                top: `${targetVp.yRatio * pageHeight + (isCleared ? 0 : baseShiftPx)}px`,
                width: `${Math.min((0.97 - targetVp.xRatio) * pageWidth, Math.max(48, targetVp.widthRatio * pageWidth + 8))}px`,
                minHeight: minHitHeightPx ? `${minHitHeightPx}px` : undefined,
                fontSize: `${edit.fontSize * scale}px`,
                lineHeight: lhRatio,
                color: edit.color,
              }}
              className={cn(
                'absolute whitespace-pre-wrap break-words rounded-[3px] transition-shadow',
                fontClassFor(edit.fontFamily),
                edit.bold && 'font-bold',
                edit.italic && 'italic',
                allowBoxPointer && 'pointer-events-auto',
                isEditMode &&
                  (isCleared
                    ? 'cursor-text hover:bg-slate-900/[0.04] hover:outline hover:outline-1 hover:outline-dashed hover:outline-slate-400/80'
                    : 'cursor-text hover:outline hover:outline-1 hover:outline-slate-400/70'),
                isEraser && 'cursor-pointer hover:outline hover:outline-1 hover:outline-rose-400/75',
                activeTool === 'select' && !isCleared && 'pointer-events-auto select-text cursor-text'
              )}
              title={
                isEraser
                  ? 'Click to restore original PDF text'
                  : isCleared
                    ? 'Deleted text — click to restore or retype'
                    : isEditMode
                      ? 'Click to edit text'
                      : 'Double-click to edit'
              }
            >
              {edit.newText}
            </div>
          </React.Fragment>
        );
      })}

      {isEditMode &&
        detectedBlocks.map((block) => {
          if (draft?.blockId === block.id || editsById.has(block.id)) return null;
          const vp = rectBaseToViewport(
            {
              xRatio: block.xRatio,
              yRatio: block.yRatio,
              widthRatio: block.widthRatio,
              heightRatio: block.heightRatio,
            },
            totalRotation
          );
          return (
            <button
              key={block.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (suppressNextClickRef.current) return;
                openEditorFromSource(block);
              }}
              style={{
                left: `${vp.xRatio * pageWidth - 2}px`,
                top: `${vp.yRatio * pageHeight - 1.5}px`,
                width: `${vp.widthRatio * pageWidth + 4}px`,
                height: `${vp.heightRatio * pageHeight + 3}px`,
              }}
              className="no-print absolute rounded-[4px] cursor-text bg-transparent hover:bg-white/35 hover:outline hover:outline-1 hover:outline-slate-400/70 transition-colors"
              title="Click to edit paragraph (or drag across blocks to merge)"
            />
          );
        })}

      {marquee && (
        <div
          aria-hidden="true"
          style={{
            left: `${Math.min(marquee.startX, marquee.curX)}px`,
            top: `${Math.min(marquee.startY, marquee.curY)}px`,
            width: `${Math.abs(marquee.curX - marquee.startX)}px`,
            height: `${Math.abs(marquee.curY - marquee.startY)}px`,
          }}
          className="no-print absolute z-25 rounded-md border border-slate-500/70 bg-slate-900/[0.05] pointer-events-none"
        />
      )}

      {draft && (
        <PdfTextEditActiveBox
          draft={draft}
          pageWidth={pageWidth}
          pageHeight={pageHeight}
          scale={scale}
          totalRotation={totalRotation}
          onChangeDraft={setDraft}
          onCommit={(next) => commitDraft(next ?? draft)}
          onRevert={() => {
            if (draft.isExistingAnnotation) onDeleteAnnotation(draft.blockId);
            setDraft(null);
          }}
        />
      )}
    </div>
  );
};
