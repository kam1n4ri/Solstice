import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Download,
  FolderOpen,
  Loader2,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { PdfPageThumb } from '../home/PdfPageThumb';
import { PdfSecurityResultState } from './usePdfSecurityState';

interface PdfSecurityResultViewProps {
  result: PdfSecurityResultState;
  onReset: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
}

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Hub-matched completion card for Protect & Unlock PDF with export & folder actions. */
export const PdfSecurityResultView: React.FC<PdfSecurityResultViewProps> = ({
  result,
  onReset,
  onOpenDocument,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [downloadedPath, setDownloadedPath] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExportCopy = async () => {
    if (!window.solsticeAPI?.pdfExportFile) return;
    setIsExporting(true);
    setExportError(null);
    try {
      let bytes = result.data;
      if (!bytes && result.filePath && window.solsticeAPI.pdfReadFile) {
        const readRes = await window.solsticeAPI.pdfReadFile(result.filePath);
        if (readRes?.success && readRes.data) {
          bytes = new Uint8Array(readRes.data);
        }
      }
      if (!bytes) {
        setExportError('Could not load saved PDF for export.');
        return;
      }
      const res = await window.solsticeAPI.pdfExportFile({
        data: bytes,
        defaultName: result.fileName,
      });
      if (res.success && res.filePath) {
        setDownloadedPath(res.filePath);
      } else if (!res.canceled && res.error) {
        setExportError(res.error);
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to export PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleReveal = () => {
    const pathToReveal = downloadedPath || result.filePath;
    if (pathToReveal && window.solsticeAPI?.revealInFolder) {
      window.solsticeAPI.revealInFolder(pathToReveal);
    }
  };

  const sizeLabel = formatSize(result.fileSize);

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-[#f6f8fb] dark:bg-[#1b1b1e] p-6 sm:p-10 animate-in fade-in duration-200 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_14px_34px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.44)] overflow-hidden">
        {result.mode === 'unlock' ? (
          <div className="h-44 w-full overflow-hidden border-b border-slate-900/[0.05] dark:border-white/[0.06]">
            <PdfPageThumb
              filePath={result.filePath}
              fileName={result.fileName}
              lastModified={result.data?.byteLength || 1}
              variant="hero"
            />
          </div>
        ) : (
          <div className="h-36 w-full border-b border-slate-900/[0.05] dark:border-white/[0.06] bg-[#fcf7f9] dark:bg-[#2b2126] flex items-center justify-center">
            <div className="w-16 h-20 rounded-xl bg-white dark:bg-[#252529] shadow-[0_8px_22px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.42)] border border-slate-900/[0.06] dark:border-transparent flex items-center justify-center text-[#141416] dark:text-[#f4f4f6]">
              <Lock className="w-6 h-6 text-slate-700 dark:text-slate-200" />
            </div>
          </div>
        )}

        <div className="p-7 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-2">
            <Check className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>{result.mode === 'protect' ? 'PDF protected' : 'PDF unlocked'}</span>
          </div>

          <h3 className="text-lg font-semibold text-on-surface tracking-[-0.02em] truncate" title={result.fileName}>
            {result.fileName}
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            {sizeLabel ? `${sizeLabel} · ` : ''}{result.msg}
          </p>

          {exportError && (
            <div className="mt-4 p-2.5 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
              {exportError}
            </div>
          )}

          {downloadedPath && (
            <div className="mt-4 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-slate-600 dark:text-slate-300">
              <span className="truncate text-[11px]">Exported to {downloadedPath}</span>
              <button
                type="button"
                onClick={handleReveal}
                className="text-xs font-medium text-on-surface hover:underline shrink-0 cursor-pointer"
              >
                Show
              </button>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2">
            {result.data && (
              <button
                type="button"
                onClick={() => onOpenDocument(result.filePath, result.data!, result.fileName)}
                className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
              >
                <span>Open in Reader</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportCopy}
                disabled={isExporting}
                className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {isExporting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                )}
                <span>{downloadedPath ? 'Export Again' : 'Export Copy'}</span>
              </button>

              <button
                type="button"
                onClick={handleReveal}
                className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>Show in Folder</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="mt-5 text-xs font-medium text-slate-400 hover:text-on-surface inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>
              {result.mode === 'protect' ? 'Protect another PDF' : 'Unlock another PDF'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
