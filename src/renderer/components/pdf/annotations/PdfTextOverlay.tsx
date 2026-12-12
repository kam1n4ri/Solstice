import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { AnnotationTool, PdfTextAnnotation } from './PdfAnnotationTypes';
import { baseToViewport } from './pdfRotationGeometry';
import { PdfTextMiniBar } from './PdfTextMiniBar';
import { useTextOverlayDrag } from './useTextOverlayDrag';

interface PdfTextOverlayProps {
  textAnnotations: PdfTextAnnotation[];
  draftPos: { xRatio: number; yRatio: number } | null;
  activeTool: AnnotationTool;
  rotation: number;
  pageWidth: number;
  pageHeight: number;
  scale: number;
  textColor: string;
  textSize: number;
  onCommitDraft: (text: string) => void;
  onCancelDraft: () => void;
  onUpdateNote: (id: string, patch: Partial<Omit<PdfTextAnnotation, 'id' | 'type' | 'pageNumber'>>) => void;
  onDuplicateNote: (ann: PdfTextAnnotation) => void;
  onDeleteAnnotation: (id: string) => void;
}

const autoResizeTextarea = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
};

/** Interactive overlay for placing, selecting, smoothly dragging, resizing, and styling PDF text notes. */
export const PdfTextOverlay: React.FC<PdfTextOverlayProps> = ({
  textAnnotations,
  draftPos,
  activeTool,
  rotation,
  pageWidth,
  pageHeight,
  scale,
  textColor,
  textSize,
  onCommitDraft,
  onCancelDraft,
  onUpdateNote,
  onDuplicateNote,
  onDeleteAnnotation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draftRef = useRef<HTMLTextAreaElement | null>(null);
  const editRef = useRef<HTMLTextAreaElement | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const { liveDrag, liveWidth, startDrag, startResize } = useTextOverlayDrag({
    containerRef,
    pageWidth,
    pageHeight,
    rotation,
    onUpdateNote,
  });

  useEffect(() => {
    if (draftPos) {
      setSelectedId(null);
      setEditingId(null);
      setDraftValue('');
      requestAnimationFrame(() => {
        draftRef.current?.focus();
        autoResizeTextarea(draftRef.current);
      });
    }
  }, [draftPos]);

  useEffect(() => {
    if (activeTool === 'pen' || activeTool === 'highlight' || activeTool === 'eraser') {
      setSelectedId(null);
      setEditingId(null);
    }
  }, [activeTool]);

  useEffect(() => {
    if (!editingId) return;
    requestAnimationFrame(() => {
      editRef.current?.focus();
      autoResizeTextarea(editRef.current);
    });
  }, [editingId]);

  useEffect(() => {
    if (!selectedId) return;
    const onOutside = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('[data-text-note]') || t?.closest('[data-text-minibar]')) return;
      setSelectedId(null);
    };
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedId(null);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onDeleteAnnotation(selectedId);
        setSelectedId(null);
      } else if (e.key === 'Enter') {
        const current = textAnnotations.find((a) => a.id === selectedId);
        if (current) {
          e.preventDefault();
          setEditingId(current.id);
          setEditValue(current.text);
        }
      }
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedId, textAnnotations, onDeleteAnnotation]);

  const draftVp = draftPos ? baseToViewport(draftPos.xRatio, draftPos.yRatio, rotation) : null;

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none z-20">
      {textAnnotations.map((ann) => {
        const baseVp = baseToViewport(ann.xRatio, ann.yRatio, rotation);
        const vpX = liveDrag?.id === ann.id ? liveDrag.vpX : baseVp.x;
        const vpY = liveDrag?.id === ann.id ? liveDrag.vpY : baseVp.y;
        const widthRatio = liveWidth?.id === ann.id ? liveWidth.widthRatio : ann.widthRatio;
        const isEditing = editingId === ann.id;
        const isSelected = selectedId === ann.id && !isEditing;
        const canInteract = activeTool === 'select' || activeTool === 'text' || activeTool === 'eraser';

        return (
          <div
            key={ann.id}
            data-text-note={ann.id}
            style={{
              left: `${vpX * pageWidth}px`,
              top: `${vpY * pageHeight}px`,
              width: widthRatio ? `${widthRatio * pageWidth}px` : undefined,
              maxWidth: widthRatio ? undefined : `${Math.max(120, (1 - vpX - 0.03) * pageWidth)}px`,
              fontSize: `${ann.fontSize * scale}px`,
              color: ann.color,
            }}
            onMouseDown={(e) => {
              if (!canInteract || e.button !== 0) return;
              e.stopPropagation();
              if (activeTool === 'eraser') {
                onDeleteAnnotation(ann.id);
                return;
              }
              setSelectedId(ann.id);
              if (!isEditing) startDrag(ann.id, e.clientX, e.clientY, vpX, vpY);
            }}
            onDoubleClick={(e) => {
              if (activeTool === 'eraser' || activeTool === 'pen' || activeTool === 'highlight') return;
              e.stopPropagation();
              setSelectedId(ann.id);
              setEditingId(ann.id);
              setEditValue(ann.text);
            }}
            className={`absolute leading-snug font-sans whitespace-pre-wrap break-words select-none rounded-xl px-1.5 py-0.5 -mx-1.5 -my-0.5 transition-shadow ${
              canInteract ? 'pointer-events-auto' : 'pointer-events-none'
            } ${
              activeTool === 'eraser'
                ? 'cursor-cell hover:bg-rose-100/75 hover:line-through'
                : isEditing
                ? 'cursor-text'
                : isSelected
                ? 'cursor-grab active:cursor-grabbing bg-white/70 border border-slate-900/20 shadow-[0_4px_14px_-4px_rgba(15,23,42,0.12)]'
                : 'cursor-grab hover:bg-white/45 hover:border hover:border-slate-900/10'
            }`}
          >
            <AnimatePresence>
              {isSelected && (
                <PdfTextMiniBar
                  color={ann.color}
                  fontSize={ann.fontSize}
                  placeBelow={vpY < 0.1}
                  alignRight={vpX > 0.56}
                  onChangeColor={(color) => onUpdateNote(ann.id, { color })}
                  onChangeFontSize={(fontSize) => onUpdateNote(ann.id, { fontSize })}
                  onEdit={() => {
                    setEditingId(ann.id);
                    setEditValue(ann.text);
                  }}
                  onDuplicate={() => onDuplicateNote(ann)}
                  onDelete={() => {
                    onDeleteAnnotation(ann.id);
                    setSelectedId(null);
                  }}
                />
              )}
            </AnimatePresence>

            {isEditing ? (
              <textarea
                ref={editRef}
                rows={1}
                value={editValue}
                onChange={(e) => {
                  setEditValue(e.target.value);
                  autoResizeTextarea(e.currentTarget);
                }}
                onBlur={() => {
                  const trimmed = editValue.trim();
                  if (!trimmed) onDeleteAnnotation(ann.id);
                  else onUpdateNote(ann.id, { text: trimmed });
                  setEditingId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setEditingId(null);
                  } else if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.blur();
                  }
                }}
                className="w-full min-w-[140px] bg-white/95 dark:bg-[#242730]/95 backdrop-blur-sm px-2 py-1 rounded-xl border border-slate-900/[0.15] dark:border-white/[0.18] shadow-[0_8px_24px_-6px_rgba(15,23,42,0.16)] focus:outline-none resize-none overflow-hidden leading-snug"
                style={{ fontSize: `${ann.fontSize * scale}px`, color: ann.color }}
              />
            ) : (
              <span>{ann.text}</span>
            )}

            {isSelected && (
              <div
                onMouseDown={(e) => {
                  e.stopPropagation();
                  const currentEl = e.currentTarget.parentElement;
                  const fallbackRatio = currentEl ? Math.max(0.16, currentEl.offsetWidth / Math.max(1, pageWidth)) : 0.3;
                  startResize(ann.id, e.clientX, widthRatio ?? fallbackRatio);
                }}
                className="no-print absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-5 flex items-center justify-center cursor-ew-resize group/resize"
                title="Drag to resize note width"
              >
                <span className="w-1 h-3.5 rounded-full bg-slate-400/80 group-hover/resize:bg-[#141416] transition-colors" />
              </div>
            )}
          </div>
        );
      })}

      {draftPos && draftVp && (
        <div
          data-text-note="draft"
          style={{
            left: `${Math.min(pageWidth - 170, Math.max(8, draftVp.x * pageWidth))}px`,
            top: `${Math.min(pageHeight - 44, Math.max(8, draftVp.y * pageHeight))}px`,
          }}
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute pointer-events-auto z-30"
        >
          <textarea
            ref={draftRef}
            rows={1}
            value={draftValue}
            onChange={(e) => {
              setDraftValue(e.target.value);
              autoResizeTextarea(e.currentTarget);
            }}
            placeholder="Write a note..."
            onBlur={() => {
              const trimmed = draftValue.trim();
              if (trimmed) onCommitDraft(trimmed);
              else onCancelDraft();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onCancelDraft();
              } else if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                const trimmed = draftValue.trim();
                if (trimmed) onCommitDraft(trimmed);
                else onCancelDraft();
              }
            }}
            style={{ fontSize: `${textSize * scale}px`, color: textColor }}
            className="min-w-[160px] max-w-[320px] bg-white/95 dark:bg-[#242730]/95 backdrop-blur-sm px-2.5 py-1.5 rounded-xl border border-slate-900/[0.15] dark:border-white/[0.18] shadow-[0_10px_28px_-6px_rgba(15,23,42,0.16)] focus:outline-none resize-none overflow-hidden leading-snug placeholder:text-slate-400"
          />
        </div>
      )}
    </div>
  );
};
