import React from 'react';
import { EyeOff, FolderOpen, Loader2, Trash2 } from 'lucide-react';
import { ActivePdfDocument } from '../PdfContainer';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';
import { PdfRedactPageCanvas } from './redact/PdfRedactPageCanvas';
import { PdfRedactResultView } from './redact/PdfRedactResultView';
import { usePdfRedactState } from './redact/usePdfRedactState';
import { cn } from '@/lib/utils';

interface PdfRedactToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

/** Standalone permanent Redact PDF tool powered by PDFium pixel-level destruction + QPDF. */
export const PdfRedactTool: React.FC<PdfRedactToolProps> = ({
  onClose,
  onOpenDocument,
  currentDocument,
}) => {
  const {
    fileData,
    fileName,
    outputName,
    setOutputName,
    pdfDoc,
    numPages,
    marks,
    colorHex,
    setColorHex,
    isProcessing,
    error,
    isDragOver,
    setIsDragOver,
    result,
    handleSelectFile,
    handleDropFiles,
    handlePickRecent,
    addMark,
    removeMark,
    clearMarks,
    handleApplyRedactions,
    handleReset,
  } = usePdfRedactState(currentDocument);

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1c1e24] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="Redact PDF"
        fileName={fileData && !result ? fileName : undefined}
        onClose={onClose}
        rightAction={
          fileData && !result ? (
            <button
              type="button"
              onClick={handleSelectFile}
              disabled={isProcessing}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2b2f3a] border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:bg-[#f6f8fb] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 active:scale-[0.98]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
              <span>Change PDF</span>
            </button>
          ) : undefined
        }
      />

      {result ? (
        <PdfRedactResultView
          result={result}
          onReset={handleReset}
          onOpenDocument={onOpenDocument}
        />
      ) : !fileData ? (
        <PdfToolDropzone
          title="Select a PDF to redact"
          description="Draw boxes over sensitive details to permanently erase underlying text and content into a clean copy."
          buttonLabel="Select PDF"
          isDragOver={isDragOver}
          error={error}
          onSelectFile={handleSelectFile}
          onDropFiles={handleDropFiles}
          onDragChange={setIsDragOver}
          onPickRecent={handlePickRecent}
        />
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {/* Floating monochrome action dock */}
          <div className="px-6 pt-4 pb-2 flex justify-center shrink-0">
            <div className="w-full max-w-4xl rounded-2xl bg-surface-container-lowest dark:bg-[#242730] border border-slate-900/[0.06] dark:border-white/[0.08] shadow-[0_6px_24px_-8px_rgba(15,23,42,0.10)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-medium text-on-surface tabular-nums">
                  {marks.length} {marks.length === 1 ? 'area' : 'areas'} marked
                </span>

                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#f6f8fb] dark:bg-[#1c1e24]">
                  {[
                    { hex: '#141416' as const, label: 'Blackout' },
                    { hex: '#ffffff' as const, label: 'Whiteout' },
                  ].map((opt) => (
                    <button
                      key={opt.hex}
                      type="button"
                      onClick={() => setColorHex(opt.hex)}
                      className={cn(
                        'px-2.5 py-1 rounded-md text-[11px] transition-all cursor-pointer',
                        colorHex === opt.hex
                          ? 'bg-white dark:bg-[#2b2f3a] text-on-surface font-semibold shadow-2xs'
                          : 'text-slate-500 hover:text-on-surface'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {marks.length > 0 && (
                  <button
                    type="button"
                    onClick={clearMarks}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-on-surface cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  placeholder="Document-redacted.pdf"
                  className="w-44 sm:w-52 h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1e24] border border-slate-900/[0.06] dark:border-white/[0.08] text-xs text-on-surface focus:outline-none"
                />

                <button
                  type="button"
                  disabled={marks.length === 0 || isProcessing}
                  onClick={handleApplyRedactions}
                  className="h-8 px-3.5 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-rose-400/20 dark:hover:bg-rose-400/30 text-[#141416] dark:text-white font-medium text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 active:scale-[0.98]"
                >
                  {isProcessing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5" />
                  )}
                  <span>{isProcessing ? 'Redacting...' : 'Apply Permanent Redaction'}</span>
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="mx-auto mt-1 px-3.5 py-2 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center gap-6 custom-scrollbar">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Drag rectangles over text, numbers, or images to erase them permanently from the saved copy.
            </p>
            {pdfDoc &&
              Array.from({ length: numPages }, (_, i) => i + 1).map((pageNumber) => (
                <PdfRedactPageCanvas
                  key={pageNumber}
                  pdfDoc={pdfDoc}
                  pageNumber={pageNumber}
                  marks={marks.filter((m) => m.pageNumber === pageNumber)}
                  previewColor={colorHex}
                  onAddMark={addMark}
                  onRemoveMark={removeMark}
                />
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
