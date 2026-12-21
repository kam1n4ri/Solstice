import React, { useState } from 'react';
import { X } from 'lucide-react';
import { OrganizeFile, OrganizePage, DragState, OrganizeCardSize } from './PdfOrganizeTypes';
import { PdfOrganizeCard } from './PdfOrganizeCard';
import { PdfOrganizeControls } from './PdfOrganizeControls';
import { PDFDocumentProxy } from '../pdfjsSetup';

interface PdfOrganizeGridProps {
  files: OrganizeFile[];
  pages: OrganizePage[];
  initialPageCount: number;
  docProxies: Map<string, PDFDocumentProxy | null>;
  selectedIds: Set<string>;
  canUndo: boolean;
  isProcessing: boolean;
  saveAsCopy?: boolean;
  error: string | null;
  onUndo: () => void;
  onSelectPage: (index: number, e: React.MouseEvent) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onBatchRotate: (delta: number) => void;
  onBatchDuplicate: () => void;
  onBatchDelete: () => void;
  onPreviewPage: (index: number) => void;
  onReorderPages: (fromIndex: number, toIndex: number, position: 'before' | 'after') => void;
  onRotatePage: (index: number, delta: number) => void;
  onRotateAll: (delta: number) => void;
  onDeletePage: (index: number) => void;
  onDuplicatePage: (index: number) => void;
  onReverseOrder: () => void;
  onResetOrder: () => void;
  onAddFiles: () => void;
  onRemoveFile: (fileId: string) => void;
  onOrganize: () => void;
  onCancel: () => void;
  isMultiFile: boolean;
}

/** Full-width drafting table layout with floating toolbar, responsive auto-fill grid, and multi-file strip. */
export const PdfOrganizeGrid: React.FC<PdfOrganizeGridProps> = ({
  files,
  pages,
  initialPageCount,
  docProxies,
  selectedIds,
  canUndo,
  isProcessing,
  saveAsCopy = true,
  error,
  onUndo,
  onSelectPage,
  onSelectAll,
  onClearSelection,
  onBatchRotate,
  onBatchDuplicate,
  onBatchDelete,
  onPreviewPage,
  onReorderPages,
  onRotatePage,
  onRotateAll,
  onDeletePage,
  onDuplicatePage,
  onReverseOrder,
  onResetOrder,
  onAddFiles,
  onRemoveFile,
  onOrganize,
  onCancel,
  isMultiFile,
}) => {
  const [dragState, setDragState] = useState<DragState>({
    draggedPageId: null,
    draggedIndex: null,
    dropTargetIndex: null,
    dropPosition: null,
  });

  const [cardSize, setCardSize] = useState<OrganizeCardSize>('medium');

  const handleDragStart = (e: React.DragEvent, index: number, pageId: string) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
    setDragState({
      draggedPageId: pageId,
      draggedIndex: index,
      dropTargetIndex: null,
      dropPosition: null,
    });
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragState.draggedIndex === null || dragState.draggedIndex === index) return;

    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();
    const midX = rect.left + rect.width / 2;
    const position: 'before' | 'after' = e.clientX < midX ? 'before' : 'after';

    if (dragState.dropTargetIndex !== index || dragState.dropPosition !== position) {
      setDragState((prev) => ({
        ...prev,
        dropTargetIndex: index,
        dropPosition: position,
      }));
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (dragState.draggedIndex === null || dragState.draggedIndex === targetIndex) {
      handleDragEnd();
      return;
    }
    const fromIndex = dragState.draggedIndex;
    const position = dragState.dropPosition || 'after';
    onReorderPages(fromIndex, targetIndex, position);
    handleDragEnd();
  };

  const handleDragEnd = () => {
    setDragState({
      draggedPageId: null,
      draggedIndex: null,
      dropTargetIndex: null,
      dropPosition: null,
    });
  };

  const gridClass =
    cardSize === 'large'
      ? 'grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-7'
      : cardSize === 'small'
      ? 'grid-cols-[repeat(auto-fill,minmax(135px,1fr))] gap-5'
      : 'grid-cols-[repeat(auto-fill,minmax(185px,1fr))] gap-6';

  const rotatedCount = pages.filter((p) => p.rotation !== 0).length;
  const pageDelta = pages.length - initialPageCount;

  return (
    <div
      className="flex-1 h-full overflow-y-auto bg-[#f6f8fb] dark:bg-[#1b1b1e] px-6 sm:px-8 pb-14 custom-scrollbar select-none"
      onClick={() => {
        if (selectedIds.size > 0) onClearSelection();
      }}
    >
      <div className="pt-4">
        <PdfOrganizeControls
          cardSize={cardSize}
          onCardSizeChange={setCardSize}
          selectedCount={selectedIds.size}
          totalPages={pages.length}
          rotatedCount={rotatedCount}
          pageDelta={pageDelta}
          canUndo={canUndo}
          isProcessing={isProcessing}
          saveAsCopy={saveAsCopy}
          onUndo={onUndo}
          onSelectAll={onSelectAll}
          onClearSelection={onClearSelection}
          onBatchRotate={onBatchRotate}
          onBatchDuplicate={onBatchDuplicate}
          onBatchDelete={onBatchDelete}
          onReverseOrder={onReverseOrder}
          onRotateAll={onRotateAll}
          onResetOrder={onResetOrder}
          onAddFiles={onAddFiles}
          onOrganize={onOrganize}
          onCancel={onCancel}
        />
      </div>

      {/* Multi-file strip & Error feedback (only shown when relevant) */}
      {(isMultiFile || error) && (
        <div
          className="max-w-7xl mx-auto mt-3 flex flex-wrap items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {isMultiFile && (
            <div className="flex items-center gap-2 flex-wrap">
              {files.map((file) => (
                <div
                  key={file.id}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-white/90 dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent text-xs"
                >
                  <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-900/[0.06] dark:bg-white/[0.1] text-on-surface">
                    {file.prefix}
                  </span>
                  <span className="truncate max-w-[160px] font-medium text-on-surface">
                    {file.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">{file.pageCount}p</span>
                  <button
                    type="button"
                    onClick={() => onRemoveFile(file.id)}
                    className="p-0.5 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Remove file"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="px-3 py-1.5 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}
        </div>
      )}

      {/* Full-Width Sheet Grid */}
      <div className="max-w-7xl mx-auto pt-6">
        {pages.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold text-on-surface">All pages have been removed.</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              Restore the original pages, undo, or add another PDF file.
            </p>
            <button
              type="button"
              onClick={onResetOrder}
              className="mt-4 h-9 px-4 rounded-xl bg-surface-container-lowest dark:bg-[#2c2c33] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.05)] dark:shadow-none text-on-surface text-xs font-medium hover:bg-white dark:hover:bg-[#36363f] transition-colors cursor-pointer"
            >
              Restore Original Pages
            </button>
          </div>
        ) : (
          <div className={`grid ${gridClass}`}>
            {pages.map((page, index) => (
              <PdfOrganizeCard
                key={page.id}
                page={page}
                displayIndex={index}
                docProxy={docProxies.get(page.fileId) || null}
                dragState={dragState}
                cardSize={cardSize}
                isSelected={selectedIds.has(page.id)}
                onSelect={(idx, e) => {
                  e.stopPropagation();
                  onSelectPage(idx, e);
                }}
                onPreview={onPreviewPage}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onDragEnd={handleDragEnd}
                onRotate={onRotatePage}
                onDelete={onDeletePage}
                onDuplicate={onDuplicatePage}
                isMultiFile={isMultiFile}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
