import React, { useEffect, useRef, useState } from 'react';
import { FileText, Scissors } from 'lucide-react';
import { SplitPartition, PartitionPalette } from './PdfSplitTypes';
import { PDFDocumentProxy } from '../../pdfjsSetup';

interface PdfSplitPageCardProps {
  pageIndex: number;
  docProxy: PDFDocumentProxy | null;
  assignedPartition?: SplitPartition;
  palette?: PartitionPalette;
  isActivePartition?: boolean;
  isDragSelected?: boolean;
  onSelectPartition?: (partitionId: string) => void;
  onSplitAfterPage?: (pageNumber: number) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  onPointerEnter?: () => void;
  isModeExtractAll?: boolean;
  isLastPage?: boolean;
}

export const PdfSplitPageCard: React.FC<PdfSplitPageCardProps> = ({
  pageIndex,
  docProxy,
  assignedPartition,
  palette,
  isActivePartition = false,
  isDragSelected = false,
  onSelectPartition,
  onSplitAfterPage,
  onPointerDown,
  onPointerEnter,
  isModeExtractAll = false,
  isLastPage = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isRendered, setIsRendered] = useState(false);
  const pageNumber = pageIndex + 1;

  useEffect(() => {
    if (!docProxy || isRendered) return;
    let isCancelled = false;

    const renderThumbnail = async () => {
      try {
        const pdfPage = await docProxy.getPage(pageNumber);
        if (isCancelled) return;

        const viewport = pdfPage.getViewport({ scale: 0.22 });
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        await pdfPage.render({
          canvasContext: ctx,
          viewport,
        }).promise;

        if (!isCancelled) setIsRendered(true);
      } catch (err) {
        console.warn(`[Split] Error rendering page ${pageNumber}:`, err);
      }
    };

    renderThumbnail();
    return () => {
      isCancelled = true;
    };
  }, [docProxy, pageNumber, isRendered]);

  const borderClass = isDragSelected
    ? 'border-rose-300 dark:border-rose-700 bg-rose-50/60 dark:bg-rose-950/35 ring-2 ring-rose-200/70 dark:ring-rose-800/50 scale-[1.01] shadow-xs'
    : isModeExtractAll
    ? 'border-rose-200/80 dark:border-rose-800/50 bg-rose-50/20 dark:bg-rose-950/20'
    : assignedPartition && palette
    ? `${palette.cardBorder} ${palette.cardBg}`
    : 'border-outline-variant/30 bg-surface-container-lowest hover:border-outline-variant/60';

  const activeRing = isActivePartition && !isDragSelected
    ? 'ring-2 ring-rose-300/40 dark:ring-rose-700/40 shadow-xs'
    : '';

  const handleClick = () => {
    if (assignedPartition && onSelectPartition) {
      onSelectPartition(assignedPartition.id);
    }
  };

  return (
    <div
      onClick={handleClick}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      className={`group relative flex flex-col items-center justify-between w-40 h-56 p-2.5 rounded-2xl border transition-all duration-150 select-none cursor-pointer shadow-xs hover:shadow-md hover:scale-[1.01] ${borderClass} ${activeRing}`}
      title={
        isModeExtractAll
          ? `Page ${pageNumber} will be exported as its own file`
          : assignedPartition
          ? `Page ${pageNumber} is assigned to ${assignedPartition.name} (Drag across pages to set partition range)`
          : `Page ${pageNumber}`
      }
    >
      {/* Top Header Badge */}
      <div className="w-full flex items-center justify-between">
        <span className="text-[10px] font-mono font-bold text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-md border border-outline-variant/25">
          Page {pageNumber}
        </span>

        {isDragSelected ? (
          <span className="text-[9px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100/80 dark:bg-rose-950/60 px-1.5 py-0.5 rounded border border-rose-200/80 dark:border-rose-800/50 shadow-2xs">
            Selected
          </span>
        ) : isModeExtractAll ? (
          <span className="text-[9px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 rounded border border-rose-200/60 dark:border-rose-800/50">
            Part {pageNumber}
          </span>
        ) : assignedPartition && palette ? (
          <span
            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border border-outline-variant/25 shadow-2xs ${palette.badgeBg} ${palette.badgeText}`}
          >
            {assignedPartition.name}
          </span>
        ) : (
          <span className="text-[9px] text-outline group-hover:text-on-surface-variant">
            Unassigned
          </span>
        )}
      </div>

      {/* Center Canvas Preview */}
      <div className="flex-1 w-full my-1.5 flex items-center justify-center overflow-hidden rounded-lg bg-surface-container-low/70 border border-outline-variant/20 relative pointer-events-none">
        <canvas
          ref={canvasRef}
          draggable={false}
          className={`max-w-full max-h-full object-contain rounded bg-white shadow-2xs transition-opacity duration-200 ${
            isRendered ? 'opacity-100' : 'opacity-0'
          }`}
        />
        {!isRendered && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-outline">
            <FileText className="w-6 h-6 animate-pulse" />
            <span className="text-[10px] mt-1 font-mono">{pageNumber}</span>
          </div>
        )}
      </div>

      {/* Bottom Footer Label & Quick Split Button */}
      <div className="w-full flex items-center justify-between px-0.5">
        <span className="text-[10px] text-on-surface-variant group-hover:text-on-surface font-medium truncate">
          {assignedPartition ? assignedPartition.name : 'Unassigned'}
        </span>

        {!isModeExtractAll && !isLastPage && onSplitAfterPage && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSplitAfterPage(pageNumber);
            }}
            className="opacity-0 group-hover:opacity-100 p-1 rounded-md bg-surface-container-lowest hover:bg-rose-50/80 dark:hover:bg-rose-950/45 text-on-surface-variant hover:text-rose-600 dark:hover:text-rose-300 border border-outline-variant/25 transition-all cursor-pointer"
            title={`Split after Page ${pageNumber}`}
          >
            <Scissors className="w-2.5 h-2.5" />
          </button>
        )}
      </div>
    </div>
  );
};
