import React from 'react';
import { ArrowUpDown, Loader2, Plus, RotateCcw } from 'lucide-react';
import { ActivePdfDocument } from '../PdfContainer';
import { PdfMergeCard } from './merge/PdfMergeCard';
import { PdfMergeResultView } from './merge/PdfMergeResultView';
import { usePdfMergeState } from './merge/usePdfMergeState';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';

interface PdfMergeToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

/** Standalone Merge PDF tool with matte blush picker, floating dock, and live Page 1 cards. */
export const PdfMergeTool: React.FC<PdfMergeToolProps> = ({
  onClose,
  onOpenDocument,
  currentDocument,
}) => {
  const {
    files,
    setFiles,
    outputName,
    setOutputName,
    isProcessing,
    error,
    result,
    setResult,
    draggedIdx,
    isDragOver,
    setIsDragOver,
    handleAddFiles,
    handleDropFiles,
    handlePickRecent,
    handleMove,
    handleRemove,
    handleSortAlphabetical,
    handleDragStart,
    handleDragOver,
    handleDrop,
    handleDragEnd,
    handleMerge,
  } = usePdfMergeState(currentDocument);

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="Merge PDF"
        fileName={
          !result && files.length > 0
            ? `${files.length} ${files.length === 1 ? 'file' : 'files'} queued`
            : undefined
        }
        onClose={onClose}
        rightAction={
          !result && files.length > 0 ? (
            <button
              type="button"
              onClick={handleAddFiles}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5 text-slate-500" />
              <span>Add PDFs</span>
            </button>
          ) : undefined
        }
      />

      {result ? (
        <PdfMergeResultView
          result={result}
          onReset={() => {
            setResult(null);
            setFiles([]);
          }}
          onClose={onClose}
          onOpenDocument={onOpenDocument}
        />
      ) : files.length === 0 ? (
        <PdfToolDropzone
          title="Select PDFs to merge"
          description="Combine multiple PDF documents into a single file in your chosen order."
          buttonLabel="Select PDFs"
          multiple
          isDragOver={isDragOver}
          error={error}
          onSelectFile={handleAddFiles}
          onDropFiles={handleDropFiles}
          onDragChange={setIsDragOver}
          onPickRecent={handlePickRecent}
        />
      ) : (
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 pb-14 custom-scrollbar">
          {/* Unified Floating Toolbar Dock */}
          <div className="pt-4">
            <div className="sticky top-4 z-30 w-full max-w-6xl mx-auto px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#252529]/95 backdrop-blur-md border border-slate-900/[0.06] dark:border-transparent shadow-[0_8px_28px_-10px_rgba(15,23,42,0.10)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 text-xs font-semibold text-on-surface">
                  {files.length} {files.length === 1 ? 'file' : 'files'}
                </span>
                <button
                  type="button"
                  onClick={handleSortAlphabetical}
                  className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Sort files alphabetically"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  <span>Sort A–Z</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFiles([])}
                  className="h-8 px-2.5 rounded-xl text-xs font-medium text-slate-500 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Clear all files"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  <span>Clear</span>
                </button>
              </div>

              <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 hidden md:inline">Output</span>
                  <input
                    type="text"
                    value={outputName}
                    onChange={(e) => setOutputName(e.target.value)}
                    placeholder="Merged_Document.pdf"
                    className="h-8 w-44 sm:w-52 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-medium text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
                  />
                </div>

                <button
                  type="button"
                  disabled={files.length < 2 || isProcessing}
                  onClick={handleMerge}
                  className="h-8 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
                >
                  {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {isProcessing
                      ? 'Merging...'
                      : files.length < 2
                      ? 'Add 1 more PDF'
                      : `Merge ${files.length} PDFs`}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="max-w-6xl mx-auto mt-3 px-3.5 py-2 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Auto-Fill Merge Cards Grid */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDrop(e)}
            className="max-w-6xl mx-auto pt-6 grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-5"
          >
            {files.map((file, idx) => (
              <PdfMergeCard
                key={file.id}
                file={file}
                index={idx}
                totalCount={files.length}
                onMove={handleMove}
                onRemove={handleRemove}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onDragEnd={handleDragEnd}
                isDragging={draggedIdx === idx}
              />
            ))}

            <button
              type="button"
              onClick={handleAddFiles}
              className="min-h-[244px] rounded-2xl border border-dashed border-slate-900/[0.12] dark:border-white/[0.12] hover:border-slate-900/[0.24] dark:hover:border-white/[0.22] bg-white/55 dark:bg-[#222226]/70 hover:bg-white dark:hover:bg-[#27272c] flex flex-col items-center justify-center text-slate-500 hover:text-on-surface transition-all cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl bg-[#f6f8fb] dark:bg-white/[0.06] flex items-center justify-center mb-2 transition-transform group-hover:scale-105">
                <Plus className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium">Add another PDF</span>
              <span className="text-[11px] text-slate-400 mt-0.5">or drop anywhere</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
