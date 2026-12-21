import React, { useEffect, useState } from 'react';
import { Check, Copy, GripVertical, Maximize2, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import { OrganizePage, DragState, OrganizeCardSize } from './PdfOrganizeTypes';
import { PDFDocumentProxy } from '../pdfjsSetup';
import { cn } from '@/lib/utils';

interface PdfOrganizeCardProps {
  page: OrganizePage;
  displayIndex: number;
  docProxy: PDFDocumentProxy | null;
  dragState: DragState;
  cardSize?: OrganizeCardSize;
  isSelected?: boolean;
  onSelect: (index: number, e: React.MouseEvent) => void;
  onPreview: (index: number) => void;
  onDragStart: (e: React.DragEvent, index: number, pageId: string) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent, targetIndex: number) => void;
  onDragEnd: () => void;
  onRotate: (index: number, delta: number) => void;
  onDelete: (index: number) => void;
  onDuplicate: (index: number) => void;
  isMultiFile: boolean;
}

/** Monochrome, crisp page thumbnail card with selection, zoom preview, and hover actions. */
export const PdfOrganizeCard: React.FC<PdfOrganizeCardProps> = ({
  page,
  displayIndex,
  docProxy,
  dragState,
  cardSize = 'medium',
  isSelected = false,
  onSelect,
  onPreview,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onRotate,
  onDelete,
  onDuplicate,
  isMultiFile,
}) => {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const isBeingDragged = dragState.draggedIndex === displayIndex;
  const isDropTarget = dragState.dropTargetIndex === displayIndex;

  useEffect(() => {
    if (!docProxy) return;
    let isCancelled = false;

    const renderThumbnail = async () => {
      try {
        const pdfPage = await docProxy.getPage(page.originalPageIndex + 1);
        if (isCancelled) return;

        const baseScale = cardSize === 'large' ? 0.6 : cardSize === 'small' ? 0.32 : 0.46;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = pdfPage.getViewport({ scale: baseScale * dpr });

        const offscreen = document.createElement('canvas');
        const ctx = offscreen.getContext('2d', { alpha: false });
        if (!ctx) return;

        offscreen.width = Math.floor(viewport.width);
        offscreen.height = Math.floor(viewport.height);

        await pdfPage.render({
          canvasContext: ctx,
          viewport,
        }).promise;

        if (!isCancelled) {
          setThumbnailUrl(offscreen.toDataURL('image/png'));
        }
      } catch (err) {
        console.warn(`[Organize] Error rendering page ${page.originalPageIndex + 1}:`, err);
      }
    };

    renderThumbnail();
    return () => {
      isCancelled = true;
    };
  }, [docProxy, page.originalPageIndex, cardSize]);

  return (
    <div
      draggable
      onClick={(e) => onSelect(displayIndex, e)}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onPreview(displayIndex);
      }}
      onDragStart={(e) => onDragStart(e, displayIndex, page.id)}
      onDragOver={(e) => onDragOver(e, displayIndex)}
      onDragLeave={onDragLeave}
      onDrop={(e) => onDrop(e, displayIndex)}
      onDragEnd={onDragEnd}
      className={cn(
        'group relative w-full flex flex-col items-center select-none transition-all duration-150',
        isBeingDragged ? 'opacity-30 scale-95' : 'opacity-100'
      )}
    >
      {/* Crisp Ink Drop Indicator */}
      {isDropTarget && dragState.dropPosition === 'before' && (
        <div className="absolute -left-2 top-0 bottom-8 w-0.5 bg-[#141416] dark:bg-white rounded-full z-30" />
      )}
      {isDropTarget && dragState.dropPosition === 'after' && (
        <div className="absolute -right-2 top-0 bottom-8 w-0.5 bg-[#141416] dark:bg-white rounded-full z-30" />
      )}

      {/* Authentic Paper Sheet Stage */}
      <div
        className={cn(
          'relative w-full aspect-[3/4] rounded-xl transition-all duration-200 flex items-center justify-center overflow-hidden cursor-pointer active:scale-[0.988]',
          'bg-white dark:bg-[#252529]',
          isSelected
            ? 'ring-2 ring-[#141416] dark:ring-white/85 shadow-[0_12px_28px_-10px_rgba(15,23,42,0.20)] dark:shadow-[0_12px_28px_rgba(0,0,0,0.55)]'
            : isDropTarget
            ? 'ring-2 ring-slate-400/70'
            : 'border border-slate-900/[0.07] dark:border-transparent shadow-[0_2px_10px_-3px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.42)] group-hover:-translate-y-1 group-hover:shadow-[0_14px_30px_-10px_rgba(15,23,42,0.16)] dark:group-hover:shadow-[0_14px_30px_rgba(0,0,0,0.55)]'
        )}
      >
        {/* Selection Check Dot */}
        <div
          className={cn(
            'absolute top-2.5 left-2.5 z-20 w-5 h-5 rounded-full flex items-center justify-center transition-all shadow-xs',
            isSelected
              ? 'bg-[#141416] text-white opacity-100 scale-100'
              : 'bg-white/95 dark:bg-[#2e2e34] border border-slate-900/[0.14] dark:border-transparent text-transparent opacity-0 group-hover:opacity-100'
          )}
        >
          <Check className="w-3 h-3 stroke-[2.4]" />
        </div>

        {/* Multi-File Prefix & Rotation Indicators */}
        <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1">
          {isMultiFile && (
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-slate-900/[0.07] dark:bg-[#141416]/75 backdrop-blur-xs text-[#141416] dark:text-[#f4f4f6]">
              {page.filePrefix}
            </span>
          )}
          {page.rotation > 0 && (
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-medium bg-slate-900/[0.07] dark:bg-white/[0.12] backdrop-blur-xs text-on-surface">
              {page.rotation}°
            </span>
          )}
        </div>

        {/* Thumbnail Sheet */}
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-200"
          style={{ transform: `rotate(${page.rotation}deg)` }}
        >
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={`Page ${displayIndex + 1}`}
              draggable={false}
              className="w-full h-full object-contain bg-white select-none pointer-events-none dark:brightness-[0.94]"
            />
          ) : (
            <div className="w-full h-full bg-[#f6f8fb] dark:bg-white/[0.03] flex flex-col items-center justify-center gap-1.5 text-slate-400">
              <GripVertical className="w-4 h-4 opacity-50" />
              <span className="text-[11px] font-mono">Page {page.originalPageIndex + 1}</span>
            </div>
          )}
        </div>

        {/* Floating Monochrome Action Dock */}
        <div
          className="absolute inset-x-2.5 bottom-2.5 p-1 rounded-xl bg-white/95 dark:bg-[#28282d]/95 backdrop-blur-md border border-slate-900/[0.08] dark:border-transparent shadow-[0_8px_20px_-4px_rgba(15,23,42,0.16)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.56)] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-around z-20"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onRotate(displayIndex, -90)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
            title="Rotate Left 90°"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onRotate(displayIndex, 90)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
            title="Rotate Right 90°"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDuplicate(displayIndex)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
            title="Duplicate Page"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onPreview(displayIndex)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
            title="Quick Preview"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(displayIndex)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50/75 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
            title="Delete Page"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Page Label */}
      <div className="mt-2 text-center">
        <span className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400 group-hover:text-on-surface transition-colors">
          {isMultiFile ? `${page.filePrefix} · ${displayIndex + 1}` : `Page ${displayIndex + 1}`}
        </span>
      </div>
    </div>
  );
};
