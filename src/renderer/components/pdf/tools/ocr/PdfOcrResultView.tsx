import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { PdfPageThumb } from '../../home/PdfPageThumb';
import { openOcrTextInDocs } from '@/lib/pdf/pdfOcrService';
import { PdfOcrResultState } from './usePdfOcrState';

interface PdfOcrResultViewProps {
  result: PdfOcrResultState;
  onReset: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
}

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Hub-matched completion card for OCR PDF with searchable PDF and extracted text actions. */
export const PdfOcrResultView: React.FC<PdfOcrResultViewProps> = ({
  result,
  onReset,
  onOpenDocument,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [isOpeningDocs, setIsOpeningDocs] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadedPath, setDownloadedPath] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const readSavedBytes = async (): Promise<Uint8Array | null> => {
    if (!window.solsticeAPI?.pdfReadFile) return null;
    const readRes = await window.solsticeAPI.pdfReadFile(result.filePath);
    return readRes?.success && readRes.data ? new Uint8Array(readRes.data) : null;
  };

  const handleOpenInReader = async () => {
    setIsOpening(true);
    setActionError(null);
    try {
      const bytes = await readSavedBytes();
      if (!bytes) {
        setActionError('Could not load searchable PDF.');
        return;
      }
      onOpenDocument(result.filePath, bytes, result.fileName);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to open searchable PDF.');
    } finally {
      setIsOpening(false);
    }
  };

  const handleExportCopy = async () => {
    if (!window.solsticeAPI?.pdfExportFile) return;
    setIsExporting(true);
    setActionError(null);
    try {
      const bytes = await readSavedBytes();
      if (!bytes) {
        setActionError('Could not load searchable PDF for export.');
        return;
      }
      const res = await window.solsticeAPI.pdfExportFile({
        data: bytes,
        defaultName: result.fileName,
      });
      if (res.success && res.filePath) {
        setDownloadedPath(res.filePath);
      } else if (!res.canceled && res.error) {
        setActionError(res.error);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to export PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyText = async () => {
    if (!result.extractedText) return;
    try {
      await navigator.clipboard.writeText(result.extractedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setActionError('Could not copy text to clipboard.');
    }
  };

  const handleOpenInDocs = async () => {
    if (!result.extractedText.trim()) return;
    setIsOpeningDocs(true);
    setActionError(null);
    try {
      const baseTitle = result.fileName.replace(/\.pdf$/i, '') || 'Scanned Text';
      await openOcrTextInDocs(`${baseTitle} (Text)`, result.extractedText);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to open text in Solstice Docs.');
    } finally {
      setIsOpeningDocs(false);
    }
  };

  const handleReveal = () => {
    const pathToReveal = downloadedPath || result.filePath;
    if (pathToReveal && window.solsticeAPI?.revealInFolder) {
      window.solsticeAPI.revealInFolder(pathToReveal);
    }
  };

  const summaryParts = [
    formatSize(result.fileSize),
    `${result.ocrPageCount} ${result.ocrPageCount === 1 ? 'page' : 'pages'} scanned`,
    result.skippedPageCount > 0 ? `${result.skippedPageCount} kept original` : '',
  ].filter(Boolean);

  return (
    <div className="flex-1 flex flex-col items-center bg-[#f6f8fb] dark:bg-[#1b1b1e] p-6 sm:p-10 animate-in fade-in duration-200 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_14px_34px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.44)] overflow-hidden">
        <div className="h-40 w-full overflow-hidden border-b border-slate-900/[0.05] dark:border-white/[0.06]">
          <PdfPageThumb
            filePath={result.filePath}
            fileName={result.fileName}
            lastModified={result.fileSize || 1}
            variant="hero"
          />
        </div>

        <div className="p-7 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-2">
            <Check className="w-3.5 h-3.5 stroke-[2.25]" />
            <span>Searchable PDF ready</span>
          </div>

          <h3 className="text-lg font-semibold text-on-surface tracking-[-0.02em] truncate" title={result.fileName}>
            {result.fileName}
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            {summaryParts.join(' · ')}
          </p>

          {actionError && (
            <div className="mt-4 p-2.5 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
              {actionError}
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
            <button
              type="button"
              onClick={handleOpenInReader}
              disabled={isOpening}
              className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
            >
              {isOpening ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              <span>Open in Reader</span>
              {!isOpening && <ArrowUpRight className="w-3.5 h-3.5" />}
            </button>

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

          {result.extractedText.trim().length > 0 && (
            <div className="mt-6 pt-5 border-t border-slate-900/[0.06] dark:border-white/[0.07] text-left">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-on-surface">Extracted Text</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-200/70 dark:hover:bg-[#383842] text-[11px] font-medium text-on-surface inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3 text-slate-500 dark:text-slate-400" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenInDocs}
                    disabled={isOpeningDocs}
                    className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-200/70 dark:hover:bg-[#383842] text-[11px] font-medium text-on-surface inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {isOpeningDocs ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileText className="w-3 h-3 text-slate-500 dark:text-slate-400" />}
                    <span>Open in Docs</span>
                  </button>
                </div>
              </div>
              <pre className="max-h-36 overflow-y-auto p-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-[11px] text-slate-600 dark:text-slate-300 font-sans whitespace-pre-wrap leading-relaxed">
                {result.extractedText}
              </pre>
            </div>
          )}

          <button
            type="button"
            onClick={onReset}
            className="mt-5 text-xs font-medium text-slate-400 hover:text-on-surface inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Scan another PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
