import React from 'react';
import { FolderOpen, Loader2, Minimize2 } from 'lucide-react';
import { PdfCompressionPreset } from '@shared/types';
import { ActivePdfDocument } from '../PdfContainer';
import { PdfPageThumb } from '../home/PdfPageThumb';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';
import { PdfCompressResultView } from './compress/PdfCompressResultView';
import { usePdfCompressState } from './compress/usePdfCompressState';
import { cn } from '@/lib/utils';

interface PdfCompressToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

const PRESETS: Array<{ id: PdfCompressionPreset; title: string; subtitle: string }> = [
  {
    id: 'light',
    title: 'Light',
    subtitle: 'Lossless cleanup — shrinks file structure while keeping images pixel-identical.',
  },
  {
    id: 'balanced',
    title: 'Balanced',
    subtitle: 'Recommended — optimizes streams and high-res images cleanly.',
  },
  {
    id: 'maximum',
    title: 'Maximum',
    subtitle: 'Smallest size — stronger image compression plus fast web loading.',
  },
];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Standalone offline Compress PDF tool powered by native QPDF optimization. */
export const PdfCompressTool: React.FC<PdfCompressToolProps> = ({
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
    preset,
    setPreset,
    isProcessing,
    error,
    isDragOver,
    setIsDragOver,
    result,
    handleSelectFile,
    handleDropFiles,
    handlePickRecent,
    handleCompress,
    handleReset,
  } = usePdfCompressState(currentDocument);

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="Compress PDF"
        fileName={fileData && !result ? fileName : undefined}
        onClose={onClose}
        rightAction={
          fileData && !result ? (
            <button
              type="button"
              onClick={handleSelectFile}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Change PDF</span>
            </button>
          ) : undefined
        }
      />

      {result ? (
        <PdfCompressResultView
          result={result}
          onReset={handleReset}
          onOpenDocument={onOpenDocument}
        />
      ) : !fileData ? (
        <PdfToolDropzone
          title="Select a PDF to compress"
          description="Shrink large PDFs offline into a clean, compact copy without touching your original file."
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
            {/* Document Strip with Page 1 Preview */}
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
                  Current size: {formatSize(fileData.byteLength)}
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
                <span className="text-xs font-semibold text-on-surface block mb-2">
                  Compression Level
                </span>
                <div className="space-y-2">
                  {PRESETS.map((opt) => {
                    const active = preset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreset(opt.id)}
                        className={cn(
                          'w-full text-left px-3.5 py-3 rounded-xl transition-all cursor-pointer flex items-start justify-between gap-3',
                          active
                            ? 'bg-[#f6f8fb] dark:bg-[#313138] shadow-[inset_0_0_0_1px_rgba(20,20,22,0.14)] dark:shadow-none'
                            : 'bg-[#f6f8fb]/50 dark:bg-[#1c1c20] hover:bg-[#f6f8fb] dark:hover:bg-[#2b2b31]'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-on-surface">{opt.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                            {opt.subtitle}
                          </div>
                        </div>
                        <span
                          className={cn(
                            'w-3.5 h-3.5 rounded-full mt-0.5 shrink-0 border transition-all',
                            active
                              ? 'border-[4px] border-[#141416] dark:border-[#f4f4f6] bg-white dark:bg-[#252529]'
                              : 'border-slate-300 dark:border-slate-600'
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-on-surface block mb-1.5">
                  Output File Name
                </label>
                <input
                  type="text"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  placeholder="Document-compressed.pdf"
                  className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs text-on-surface placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
                />
              </div>

              <button
                type="button"
                disabled={!fileData || isProcessing}
                onClick={handleCompress}
                className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 active:scale-[0.99]"
              >
                {isProcessing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Minimize2 className="w-3.5 h-3.5" />
                )}
                <span>{isProcessing ? 'Compressing PDF...' : 'Compress PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
