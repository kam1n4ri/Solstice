import React from 'react';
import { ChevronLeft, ChevronRight, GripVertical, Image as ImageIcon, Trash2 } from 'lucide-react';
import { ImageItem } from './PdfConvertTypes';
import { cn } from '@/lib/utils';

interface PdfImageCardProps {
  item: ImageItem;
  index: number;
  totalCount: number;
  onMove: (index: number, direction: 'left' | 'right') => void;
  onRemove: (index: number) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
  isDragging?: boolean;
  isDropTarget?: boolean;
  dropSide?: 'before' | 'after' | null;
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Clean gallery image card with lightweight thumbnail stage and jitter-free drop indicators. */
export const PdfImageCard: React.FC<PdfImageCardProps> = ({
  item,
  index,
  totalCount,
  onMove,
  onRemove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  isDragging = false,
  isDropTarget = false,
  dropSide = null,
}) => {
  const sizeLabel = formatSize(item.fileSize);

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, index)}
      onDragOver={(e) => onDragOver(e, index)}
      onDrop={(e) => onDrop(e, index)}
      onDragEnd={onDragEnd}
      className="group relative flex flex-col select-none"
    >
      {isDropTarget && dropSide === 'before' && (
        <div className="absolute -left-2.5 top-2 bottom-8 w-0.5 rounded-full bg-[#141416] dark:bg-white z-30" />
      )}
      {isDropTarget && dropSide === 'after' && (
        <div className="absolute -right-2.5 top-2 bottom-8 w-0.5 rounded-full bg-[#141416] dark:bg-white z-30" />
      )}

      {/* Elevated Image Sheet */}
      <div
        className={cn(
          'relative h-48 w-full rounded-2xl bg-white dark:bg-[#252529] overflow-hidden flex items-center justify-center p-3 transition-all duration-200 cursor-grab active:cursor-grabbing',
          isDragging
            ? 'ring-2 ring-[#141416] dark:ring-white/85 shadow-[0_14px_30px_-10px_rgba(15,23,42,0.18)] scale-[0.98]'
            : isDropTarget
            ? 'ring-2 ring-slate-400/70'
            : 'border border-slate-900/[0.06] hover:border-slate-900/[0.12] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.32)] group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]'
        )}
      >
        {item.previewUrl ? (
          <img
            src={item.previewUrl}
            alt={item.fileName}
            draggable={false}
            decoding="async"
            className="max-w-full max-h-full object-contain rounded-lg transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="w-full h-full rounded-xl bg-[#f6f8fb] dark:bg-white/[0.04] flex items-center justify-center">
            <ImageIcon className="w-6 h-6 text-slate-300 dark:text-slate-600 animate-pulse" />
          </div>
        )}

        {/* Order Index Pill */}
        <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/95 dark:bg-[#28282d]/95 shadow-[0_1px_4px_rgba(15,23,42,0.10)] text-[11px] font-mono font-semibold text-on-surface">
          <GripVertical className="w-3 h-3 text-slate-400" />
          <span>{index + 1}</span>
        </div>

        {/* Hover Remove */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(index);
          }}
          title="Remove image"
          className="absolute top-2.5 right-2.5 h-7 w-7 rounded-lg bg-white/95 dark:bg-[#28282d]/95 shadow-[0_1px_4px_rgba(15,23,42,0.10)] text-slate-400 hover:text-rose-600 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>

        {/* Quick Left/Right Shift Arrows on Hover */}
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              onMove(index, 'left');
            }}
            title="Move earlier"
            className="h-7 w-7 rounded-lg bg-white/95 dark:bg-[#28282d]/95 shadow-[0_1px_4px_rgba(15,23,42,0.10)] text-slate-600 dark:text-slate-300 hover:text-on-surface disabled:opacity-25 flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={index === totalCount - 1}
            onClick={(e) => {
              e.stopPropagation();
              onMove(index, 'right');
            }}
            title="Move later"
            className="h-7 w-7 rounded-lg bg-white/95 dark:bg-[#28282d]/95 shadow-[0_1px_4px_rgba(15,23,42,0.10)] text-slate-600 dark:text-slate-300 hover:text-on-surface disabled:opacity-25 flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Caption Row Below Sheet */}
      <div className="mt-2 px-1 flex items-center justify-between gap-2 min-w-0">
        <span className="text-xs font-medium text-on-surface truncate" title={item.fileName}>
          {item.fileName}
        </span>
        {sizeLabel && (
          <span className="text-[11px] font-mono text-slate-400 shrink-0">
            {sizeLabel}
          </span>
        )}
      </div>
    </div>
  );
};
