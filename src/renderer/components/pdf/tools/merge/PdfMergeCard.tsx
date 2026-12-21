import React from 'react';
import { ChevronLeft, ChevronRight, GripVertical, Trash2 } from 'lucide-react';
import { MergeFileItem } from './PdfMergeTypes';
import { PdfPageThumb } from '../../home/PdfPageThumb';
import { cn } from '@/lib/utils';

interface PdfMergeCardProps {
  file: MergeFileItem;
  index: number;
  totalCount: number;
  onMove: (index: number, direction: 'left' | 'right') => void;
  onRemove: (index: number) => void;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
  isDragging?: boolean;
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Monochrome merge card with live Page 1 thumbnail and drag/step reordering. */
export const PdfMergeCard: React.FC<PdfMergeCardProps> = ({
  file,
  index,
  totalCount,
  onMove,
  onRemove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  isDragging = false,
}) => {
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, index)}
      onDragOver={(e) => onDragOver(e, index)}
      onDrop={(e) => onDrop(e, index)}
      onDragEnd={onDragEnd}
      className={cn(
        'group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border transition-all duration-200 select-none cursor-grab active:cursor-grabbing',
        isDragging
          ? 'ring-2 ring-[#141416]/25 dark:ring-white/30 border-transparent shadow-[0_14px_30px_-10px_rgba(15,23,42,0.16)] scale-[0.985]'
          : 'border-slate-900/[0.06] hover:border-slate-900/[0.12] dark:border-transparent dark:hover:bg-[#2a2a2f] shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.32)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)]'
      )}
    >
      {/* Top Preview Stage */}
      <div className="relative h-40 w-full overflow-hidden">
        <PdfPageThumb
          filePath={file.filePath || ''}
          fileName={file.fileName}
          lastModified={file.fileSize}
          variant="card"
        />

        {/* Order Index Badge */}
        <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/95 dark:bg-[#28282d]/95 backdrop-blur-xs shadow-[0_1px_4px_rgba(15,23,42,0.10)] text-[11px] font-mono font-semibold text-on-surface">
          <GripVertical className="w-3 h-3 text-slate-400" />
          <span>{index + 1}</span>
        </div>

        {/* Remove Action */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(index);
          }}
          title="Remove from merge list"
          className="absolute top-2.5 right-2.5 h-7 w-7 rounded-lg bg-white/95 dark:bg-[#28282d]/95 backdrop-blur-xs shadow-[0_1px_4px_rgba(15,23,42,0.10)] text-slate-400 hover:text-rose-600 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* File Info + Step Arrows */}
      <div className="px-3.5 py-3 border-t border-slate-900/[0.045] dark:border-white/[0.06] space-y-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-on-surface truncate" title={file.fileName}>
            {file.fileName}
          </p>
          <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
            {formatSize(file.fileSize)}
          </p>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-slate-900/[0.045] dark:border-white/[0.06]">
          <button
            type="button"
            disabled={index === 0}
            onClick={(e) => {
              e.stopPropagation();
              onMove(index, 'left');
            }}
            title="Move earlier"
            className="p-1 rounded-lg text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] disabled:opacity-20 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10.5px] text-slate-400 dark:text-slate-500">
            Position {index + 1}
          </span>
          <button
            type="button"
            disabled={index === totalCount - 1}
            onClick={(e) => {
              e.stopPropagation();
              onMove(index, 'right');
            }}
            title="Move later"
            className="p-1 rounded-lg text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] disabled:opacity-20 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
