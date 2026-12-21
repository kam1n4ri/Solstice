import React from 'react';
import { Check, Download, FolderOpen, Loader2, ScanText } from 'lucide-react';
import { ActivePdfDocument } from '../PdfContainer';
import { PdfPageThumb } from '../home/PdfPageThumb';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';
import { OCR_LANGUAGE_CATALOG } from '@/lib/pdf/pdfOcrService';
import { PdfOcrResultView } from './ocr/PdfOcrResultView';
import { usePdfOcrState } from './ocr/usePdfOcrState';
import { cn } from '@/lib/utils';

interface PdfOcrToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Standalone offline OCR tool powered by PDFium, Tesseract, and QPDF. */
export const PdfOcrTool: React.FC<PdfOcrToolProps> = ({
  onClose,
  onOpenDocument,
  currentDocument,
}) => {
  const {
    filePath,
    fileData,
    fileName,
    outputName,
    setOutputName,
    installedLangs,
    selectedLangs,
    downloadingLang,
    dpi,
    setDpi,
    skipTextPages,
    setSkipTextPages,
    isProcessing,
    progress,
    error,
    isDragOver,
    setIsDragOver,
    result,
    handleSelectFile,
    handleDropFiles,
    handlePickRecent,
    handleToggleLanguage,
    handleRunOcr,
    handleReset,
  } = usePdfOcrState(currentDocument);

  const progressRatio =
    progress && progress.totalPages > 0
      ? Math.min(100, Math.round((progress.currentPage / progress.totalPages) * 100))
      : 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="Recognize Text (OCR)"
        fileName={fileData && !result ? fileName : undefined}
        onClose={onClose}
        rightAction={
          fileData && !result ? (
            <button
              type="button"
              onClick={handleSelectFile}
              disabled={isProcessing}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 active:scale-[0.98]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Change PDF</span>
            </button>
          ) : undefined
        }
      />

      {result ? (
        <PdfOcrResultView
          result={result}
          onReset={handleReset}
          onOpenDocument={onOpenDocument}
        />
      ) : !fileData ? (
        <PdfToolDropzone
          title="Select a scanned PDF for OCR"
          description="Make scanned pages searchable and selectable offline, or extract text straight into Solstice Docs."
          buttonLabel="Select PDF"
          isDragOver={isDragOver}
          error={error}
          onSelectFile={handleSelectFile}
          onDropFiles={handleDropFiles}
          onDragChange={setIsDragOver}
          onPickRecent={handlePickRecent}
        />
      ) : (
        <div className="flex-1 flex flex-col items-center bg-[#f6f8fb] dark:bg-[#1b1b1e] px-6 sm:px-10 pt-8 pb-12 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_14px_34px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.44)] overflow-hidden">
            <div className="flex items-center gap-4 p-5 border-b border-slate-900/[0.05] dark:border-white/[0.06] bg-[#fcf7f9]/55 dark:bg-[#2b2126]">
              <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 border border-slate-900/[0.06] dark:border-transparent">
                <PdfPageThumb
                  filePath={filePath || ''}
                  fileName={fileName}
                  lastModified={fileData.byteLength}
                  variant="card"
                />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-on-surface truncate" title={fileName}>
                  {fileName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {formatSize(fileData.byteLength)} · English built in offline
                </p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {error && (
                <div className="px-3 py-2 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-on-surface">Languages</span>
                  <span className="text-[11px] text-slate-400">Pick up to 3</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {OCR_LANGUAGE_CATALOG.map((lang) => {
                    const installed = installedLangs.includes(lang.code);
                    const selected = selectedLangs.includes(lang.code);
                    const downloading = downloadingLang === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        disabled={isProcessing || Boolean(downloadingLang)}
                        onClick={() => handleToggleLanguage(lang.code)}
                        className={cn(
                          'h-7 px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50',
                          selected
                            ? 'bg-[#141416] dark:bg-[#383842] text-white dark:text-[#f4f4f6]'
                            : installed
                              ? 'bg-[#f6f8fb] dark:bg-[#1c1c20] text-on-surface hover:bg-slate-200/70 dark:hover:bg-[#2f2f36]'
                              : 'bg-[#f6f8fb]/60 dark:bg-[#1c1c20]/70 text-slate-500 dark:text-slate-400 hover:text-on-surface dark:hover:bg-[#2b2b31]'
                        )}
                        title={
                          installed
                            ? `${lang.label} (Ready offline)`
                            : `Download ${lang.label} model (~4 MB)`
                        }
                      >
                        {downloading ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : selected ? (
                          <Check className="w-3 h-3" />
                        ) : !installed ? (
                          <Download className="w-3 h-3 opacity-60" />
                        ) : null}
                        <span>{lang.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-on-surface block mb-2">
                  Scan Quality
                </span>
                <div className="grid grid-cols-2 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                  {[
                    { value: 200 as const, label: 'Standard (200 DPI)' },
                    { value: 300 as const, label: 'High Detail (300 DPI)' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isProcessing}
                      onClick={() => setDpi(opt.value)}
                      className={cn(
                        'py-1.5 rounded-lg text-xs transition-all cursor-pointer',
                        dpi === opt.value
                          ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                          : 'text-slate-500 dark:text-slate-400 hover:text-on-surface font-medium'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={skipTextPages}
                  disabled={isProcessing}
                  onChange={(e) => setSkipTextPages(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-[#141416] dark:accent-white cursor-pointer"
                />
                <span>Skip pages that already contain selectable text</span>
              </label>

              <div>
                <label className="text-xs font-semibold text-on-surface block mb-1.5">
                  Output File Name
                </label>
                <input
                  type="text"
                  value={outputName}
                  disabled={isProcessing}
                  onChange={(e) => setOutputName(e.target.value)}
                  placeholder="Document-searchable.pdf"
                  className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs text-on-surface placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
                />
              </div>

              {isProcessing && progress && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{progress.message}</span>
                    {progress.totalPages > 0 && (
                      <span className="tabular-nums">{progressRatio}%</span>
                    )}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#f6f8fb] dark:bg-[#1c1c20] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#141416] dark:bg-[#e5c2ce] transition-all duration-300"
                      style={{ width: `${Math.max(8, progressRatio)}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={!fileData || isProcessing || Boolean(downloadingLang)}
                onClick={handleRunOcr}
                className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 active:scale-[0.99]"
              >
                {isProcessing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ScanText className="w-3.5 h-3.5" />
                )}
                <span>{isProcessing ? 'Recognizing Text...' : 'Make PDF Searchable'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
