import React, { useEffect, useState } from 'react';
import { FolderOpen, Plus } from 'lucide-react';
import { PdfToolHeader } from '../shared/PdfToolHeader';
import { PdfImageCard } from './PdfImageCard';
import { PdfConvertResultView } from './PdfConvertResultView';
import { PdfImagesToPdfControls } from './PdfImagesToPdfControls';
import { usePdfImagesToPdf } from './usePdfImagesToPdf';
import { cn } from '@/lib/utils';

interface PdfImagesToPdfViewProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  onActiveChange?: (active: boolean) => void;
}

/** Images-to-PDF workspace with top-aligned matte drop card when idle and clean tool header when active. */
export const PdfImagesToPdfView: React.FC<PdfImagesToPdfViewProps> = ({
  onClose,
  onOpenDocument,
  onActiveChange,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const {
    images, fitMode, setFitMode, orientation, setOrientation, margin, setMargin,
    outputName, setOutputName, isProcessing, error, result, draggedIdx, dropTargetIdx,
    handleSelectImages, handleDropFiles, handleMove, handleRemove, handleClear,
    handleSortByName, handleReverseOrder, handleReset,
    handleDragStart, handleDragOverCard, handleDropCard, handleDragEnd, handleConvert,
  } = usePdfImagesToPdf();

  const isActive = images.length > 0 || Boolean(result);

  useEffect(() => {
    onActiveChange?.(isActive);
  }, [isActive, onActiveChange]);

  if (result) {
    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <PdfToolHeader title="Images to PDF" onClose={onClose} />
        <PdfConvertResultView
          result={result}
          onReset={handleReset}
          onClose={onClose}
          onOpenDocument={onOpenDocument}
        />
      </div>
    );
  }

  return (
    <div
      className="flex-1 flex flex-col bg-[#f6f8fb] dark:bg-[#1b1b1e] overflow-hidden"
      onDragOver={(e) => {
        if (draggedIdx !== null) return;
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        setIsDragOver(false);
        if (draggedIdx === null) {
          handleDropFiles(e);
        }
      }}
    >
      {isActive && (
        <PdfToolHeader
          title="Images to PDF"
          fileName={`${images.length} ${images.length === 1 ? 'image' : 'images'} ready`}
          onClose={onClose}
          rightAction={
            <button
              type="button"
              onClick={handleSelectImages}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5 text-slate-500" />
              <span>Add Images</span>
            </button>
          }
        />
      )}

      {images.length === 0 ? (
        <div className="flex-1 overflow-y-auto px-6 sm:px-10 pt-2 pb-10">
          <div className="max-w-3xl w-full mx-auto">
            <div
              className={cn(
                'solstice-stage-rose group relative w-full rounded-2xl overflow-hidden transition-all duration-200',
                'shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_30px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_14px_36px_-12px_rgba(0,0,0,0.52)]',
                isDragOver
                  ? 'scale-[0.996] bg-[linear-gradient(155deg,#fae8ee_0%,#f7d6e0_55%,#f0c2d0_100%)] dark:bg-[linear-gradient(155deg,#3d2a33_0%,#33232b_55%,#291c22_100%)]'
                  : 'bg-[linear-gradient(155deg,#fdf0f3_0%,#fae0e7_48%,#f5ced9_82%,#eebcc9_100%)] dark:bg-[linear-gradient(155deg,#33242b_0%,#2b1f25_52%,#23191e_100%)]'
              )}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 dark:opacity-10"
                style={{
                  background: 'linear-gradient(20deg, rgba(255,255,255,0.42) 0%, transparent 48%)',
                }}
              />

              <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 px-7 py-7 sm:px-9 sm:py-8">
                <div className="flex-1 flex flex-col items-start text-left max-w-md">
                  <h2 className="text-[20px] sm:text-[22px] font-semibold text-[#141416] dark:text-[#f5f5f7] tracking-[-0.02em] leading-snug">
                    {isDragOver ? 'Release to add images' : 'Turn photos & scans into a PDF'}
                  </h2>
                  <p className="text-xs text-[#141416]/65 dark:text-[#f5f5f7]/75 mt-1.5 leading-relaxed">
                    Select PNG, JPG, or WebP images or drop them anywhere here. Rearrange their order and choose page sizing before saving.
                  </p>

                  {error && (
                    <div className="mt-3.5 px-3 py-2 rounded-xl bg-white/75 dark:bg-rose-950/60 text-xs text-rose-700 dark:text-rose-200">
                      {error}
                    </div>
                  )}

                  <div className="flex items-center gap-3 mt-5">
                    <button
                      type="button"
                      onClick={handleSelectImages}
                      className="h-9 px-4 rounded-xl bg-white/90 hover:bg-white dark:bg-[#f5f5f7] dark:hover:bg-white text-[#141416] shadow-[0_2px_8px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.4)] active:scale-[0.98] text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-slate-600" />
                      <span>Select Images</span>
                    </button>
                    <span className="text-[11px] text-[#141416]/50 dark:text-[#f5f5f7]/65">PNG, JPG, WebP</span>
                  </div>
                </div>

                {/* Geometric Picture + Sheet Illustration */}
                <div className="hidden md:flex items-center justify-center shrink-0 w-44 h-32">
                  <div className="relative w-36 h-28 flex items-center justify-center">
                    <div className="w-20 h-20 rounded-xl bg-white/75 dark:bg-[#d5d8e0]/80 -translate-x-4 -translate-y-1 p-3 flex flex-col justify-between shadow-xs dark:shadow-[0_10px_24px_rgba(0,0,0,0.6)] transition-transform duration-300 group-hover:-translate-x-5">
                      <div className="w-3 h-3 rounded-full bg-[#e6a4b7] dark:bg-[#d87290] self-end" />
                      <svg viewBox="0 0 48 22" className="w-full h-5" fill="none" aria-hidden="true">
                        <path d="M0 22 L15 7 L26 16 L35 10 L48 22 Z" className="fill-[#e6a4b7]/70 dark:fill-[#d87290]/75" />
                      </svg>
                    </div>
                    <div className="w-20 h-24 rounded-xl bg-white dark:bg-[#e8eaef] shadow-[0_12px_26px_-10px_rgba(15,23,42,0.16)] dark:shadow-[0_16px_32px_-8px_rgba(0,0,0,0.75)] translate-x-5 translate-y-1 p-3 flex flex-col justify-between transition-transform duration-300 group-hover:translate-x-6">
                      <div className="space-y-1.5">
                        <div className="h-1.5 w-7 rounded-full bg-[#e6a4b7] dark:bg-[#d87290]" />
                        <div className="h-1.5 w-full rounded-full bg-slate-200/85 dark:bg-slate-400/45" />
                        <div className="h-1.5 w-4/5 rounded-full bg-slate-200/65 dark:bg-slate-400/35" />
                      </div>
                      <div className="h-1 w-5 rounded-full bg-slate-200/70 dark:bg-slate-400/35 self-end" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 pb-14 custom-scrollbar">
          <div className="pt-4">
            <PdfImagesToPdfControls
              imageCount={images.length}
              fitMode={fitMode}
              setFitMode={setFitMode}
              orientation={orientation}
              setOrientation={setOrientation}
              margin={margin}
              setMargin={setMargin}
              outputName={outputName}
              setOutputName={setOutputName}
              isProcessing={isProcessing}
              onSortByName={handleSortByName}
              onReverseOrder={handleReverseOrder}
              onClear={handleClear}
              onConvert={handleConvert}
            />
          </div>

          {error && (
            <div className="max-w-6xl mx-auto mt-3 px-3.5 py-2 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDragEnd()}
            className="max-w-6xl mx-auto pt-6 grid grid-cols-[repeat(auto-fill,minmax(195px,1fr))] gap-5"
          >
            {images.map((item, idx) => {
              const isDropTarget =
                dropTargetIdx === idx && draggedIdx !== null && draggedIdx !== idx;
              const dropSide = isDropTarget
                ? draggedIdx < idx
                  ? 'after'
                  : 'before'
                : null;
              return (
                <PdfImageCard
                  key={item.id}
                  item={item}
                  index={idx}
                  totalCount={images.length}
                  onMove={handleMove}
                  onRemove={handleRemove}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOverCard}
                  onDrop={handleDropCard}
                  onDragEnd={handleDragEnd}
                  isDragging={draggedIdx === idx}
                  isDropTarget={isDropTarget}
                  dropSide={dropSide}
                />
              );
            })}

            <button
              type="button"
              onClick={handleSelectImages}
              className="h-48 rounded-2xl border border-dashed border-slate-900/[0.12] dark:border-white/[0.12] hover:border-slate-900/[0.24] dark:hover:border-white/[0.22] bg-white/55 dark:bg-[#222226]/70 hover:bg-white dark:hover:bg-[#27272c] flex flex-col items-center justify-center text-slate-500 hover:text-on-surface transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-[#f6f8fb] dark:bg-white/[0.06] flex items-center justify-center mb-2 transition-transform group-hover:scale-105">
                <Plus className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium">Add more images</span>
              <span className="text-[11px] text-slate-400 mt-0.5">or drop anywhere</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
