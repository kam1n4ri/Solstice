import React, { useEffect, useRef } from 'react';
import { GripHorizontal } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { rectBaseToViewport, viewportToBase } from './pdfRotationGeometry';
import { PdfTextEditMiniBar } from './PdfTextEditMiniBar';
import {
  ActiveEditDraft,
  computeBaselineTopShiftPx,
  fontClassFor,
} from './pdfTextEditTypes';
import { cn } from '@/lib/utils';

interface PdfTextEditActiveBoxProps {
  draft: ActiveEditDraft;
  pageWidth: number;
  pageHeight: number;
  scale: number;
  totalRotation: number;
  onChangeDraft: React.Dispatch<React.SetStateAction<ActiveEditDraft | null>>;
  onCommit: (next?: ActiveEditDraft | null) => void;
  onRevert: () => void;
}

const autoResizeTextarea = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

/** Inline active text replacement editor with per-line paper patches, drag-move, width resize, and nudging. */
export const PdfTextEditActiveBox: React.FC<PdfTextEditActiveBoxProps> = ({
  draft,
  pageWidth,
  pageHeight,
  scale,
  totalRotation,
  onChangeDraft,
  onCommit,
  onRevert,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
        autoResizeTextarea(el);
      }
    });
  }, [draft.blockId]);

  useEffect(() => {
    autoResizeTextarea(textareaRef.current);
  }, [draft.widthRatio, draft.fontSize, draft.lineHeightRatio, draft.newText]);

  const coverRects = draft.origLineRects.length
    ? draft.origLineRects
    : [
        {
          xRatio: draft.origXRatio,
          yRatio: draft.origYRatio,
          widthRatio: draft.origWidthRatio,
          heightRatio: draft.origHeightRatio,
        },
      ];

  const targetVp = rectBaseToViewport(
    {
      xRatio: draft.xRatio,
      yRatio: draft.yRatio,
      widthRatio: draft.widthRatio,
      heightRatio: draft.heightRatio,
    },
    totalRotation
  );

  const baselineShiftPx = computeBaselineTopShiftPx(
    draft.fontSize,
    scale,
    draft.baselineOffsetRatio,
    draft.lineHeightRatio
  );
  const placeBelow = targetVp.yRatio < 0.13;
  const alignRight = targetVp.xRatio > 0.56;

  const startDragMove = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const initVpX = targetVp.xRatio;
    const initVpY = targetVp.yRatio;

    const onMove = (ev: MouseEvent) => {
      const nextVpX = Math.max(0.01, Math.min(0.95, initVpX + (ev.clientX - startX) / pageWidth));
      const nextVpY = Math.max(0.01, Math.min(0.95, initVpY + (ev.clientY - startY) / pageHeight));
      const basePt = viewportToBase(nextVpX, nextVpY, totalRotation);
      onChangeDraft((d) => (d ? { ...d, xRatio: basePt.x, yRatio: basePt.y } : d));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startWidthResize = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const isSideways = totalRotation % 180 !== 0;
    const initW = Math.max(draft.widthRatio, draft.origWidthRatio);
    const axisPx = isSideways ? pageHeight : pageWidth;

    const onMove = (ev: MouseEvent) => {
      const deltaRatio = (ev.clientX - startX) / Math.max(1, axisPx);
      const nextW = Math.max(0.06, Math.min(0.96 - draft.xRatio, initW + deltaRatio));
      onChangeDraft((d) => (d ? { ...d, widthRatio: nextW, customWidth: true } : d));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const nudgeByPixels = (dxPx: number, dyPx: number) => {
    const nextVpX = Math.max(0.01, Math.min(0.95, targetVp.xRatio + dxPx / pageWidth));
    const nextVpY = Math.max(0.01, Math.min(0.95, targetVp.yRatio + dyPx / pageHeight));
    const basePt = viewportToBase(nextVpX, nextVpY, totalRotation);
    onChangeDraft((d) => (d ? { ...d, xRatio: basePt.x, yRatio: basePt.y } : d));
  };

  const boxWidthPx = Math.max(
    84,
    Math.min((0.97 - targetVp.xRatio) * pageWidth, targetVp.widthRatio * pageWidth + 14)
  );

  return (
    <>
      {coverRects.map((r, idx) => {
        const vp = rectBaseToViewport(r, totalRotation);
        return (
          <div
            key={idx}
            aria-hidden="true"
            style={{
              left: `${vp.xRatio * pageWidth - 2.5}px`,
              top: `${vp.yRatio * pageHeight - 2}px`,
              width: `${vp.widthRatio * pageWidth + 5}px`,
              height: `${vp.heightRatio * pageHeight + 4.5}px`,
              backgroundColor: draft.bgColor || '#ffffff',
            }}
            className="absolute pointer-events-none rounded-[2px]"
          />
        );
      })}

      <div
        data-text-edit-box="true"
        style={{
          left: `${targetVp.xRatio * pageWidth - 3}px`,
          top: `${targetVp.yRatio * pageHeight + baselineShiftPx - 3}px`,
          width: `${boxWidthPx}px`,
          backgroundColor: draft.bgColor || '#ffffff',
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="absolute z-30 rounded-md ring-1 ring-slate-900/25 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.22)] px-1 py-0.5 pointer-events-auto group/editbox"
      >
        <AnimatePresence>
          <PdfTextEditMiniBar
            fontFamily={draft.fontFamily}
            bold={draft.bold}
            italic={draft.italic}
            fontSize={draft.fontSize}
            color={draft.color}
            originalColor={draft.originalColor}
            isModified={draft.isExistingAnnotation || draft.newText !== draft.origText}
            placeBelow={placeBelow}
            alignRight={alignRight}
            onChangeFamily={(fontFamily) => onChangeDraft((d) => (d ? { ...d, fontFamily } : d))}
            onToggleBold={() => onChangeDraft((d) => (d ? { ...d, bold: !d.bold } : d))}
            onToggleItalic={() => onChangeDraft((d) => (d ? { ...d, italic: !d.italic } : d))}
            onChangeFontSize={(fontSize) => onChangeDraft((d) => (d ? { ...d, fontSize } : d))}
            onChangeColor={(color) => onChangeDraft((d) => (d ? { ...d, color } : d))}
            onClearText={() => onCommit({ ...draft, newText: '' })}
            onRevert={onRevert}
          />
        </AnimatePresence>

        {/* Top subtle drag-move handle */}
        <div
          onMouseDown={startDragMove}
          title="Drag to move (or Alt + Arrow keys to nudge 1px)"
          className="absolute -top-2.5 right-2 h-3.5 px-1.5 rounded-full bg-white dark:bg-[#28282d] border border-slate-900/[0.1] dark:border-transparent shadow-xs flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing opacity-0 group-hover/editbox:opacity-100 transition-opacity"
        >
          <GripHorizontal className="w-3 h-3" />
        </div>

        <textarea
          ref={textareaRef}
          value={draft.newText}
          rows={1}
          onChange={(e) => {
            const val = e.target.value;
            onChangeDraft((d) => (d ? { ...d, newText: val } : d));
            autoResizeTextarea(e.target);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              onCommit(draft);
              return;
            }
            if (e.altKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
              e.preventDefault();
              const step = e.shiftKey ? 5 : 1;
              if (e.key === 'ArrowUp') nudgeByPixels(0, -step);
              if (e.key === 'ArrowDown') nudgeByPixels(0, step);
              if (e.key === 'ArrowLeft') nudgeByPixels(-step, 0);
              if (e.key === 'ArrowRight') nudgeByPixels(step, 0);
            }
          }}
          style={{
            fontSize: `${draft.fontSize * scale}px`,
            lineHeight: draft.lineHeightRatio,
            color: draft.color,
            backgroundColor: 'transparent',
          }}
          className={cn(
            'w-full resize-none outline-none border-none p-0 overflow-hidden block',
            fontClassFor(draft.fontFamily),
            draft.bold && 'font-bold',
            draft.italic && 'italic'
          )}
        />

        {/* Right-edge width resize handle */}
        <div
          onMouseDown={startWidthResize}
          title="Drag to adjust wrap width"
          className="absolute top-1 bottom-1 -right-1.5 w-2.5 cursor-ew-resize flex items-center justify-center group/resize"
        >
          <span className="w-1 h-4 rounded-full bg-slate-400/70 group-hover/resize:bg-slate-700 transition-colors" />
        </div>
      </div>
    </>
  );
};
