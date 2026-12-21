import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Download,
  FolderArchive,
  FolderOpen,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { SplitResultFile } from './PdfSplitTypes';
import { PdfPageThumb } from '../../home/PdfPageThumb';

interface PdfSplitResultViewProps {
  files: SplitResultFile[];
  onReset: () => void;
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
}

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Hub-matched completion card listing generated split PDFs with batch & individual export. */
export const PdfSplitResultView: React.FC<PdfSplitResultViewProps> = ({
  files,
  onReset,
  onOpenDocument,
}) => {
  const [isExportingAll, setIsExportingAll] = useState(false);
  const [downloadingIndex, setDownloadingIndex] = useState<number | null>(null);
  const [savedFolder, setSavedFolder] = useState<string | null>(null);
  const [downloadedPaths, setDownloadedPaths] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  const handleDownloadSingle = async (file: SplitResultFile, index: number) => {
    if (!window.solsticeAPI?.pdfExportFile || !file.data) return;
    setDownloadingIndex(index);
    setError(null);
    try {
      const res = await window.solsticeAPI.pdfExportFile({
        data: file.data,
        defaultName: file.fileName,
      });
      if (res.success && res.filePath) {
        setDownloadedPaths((prev) => ({ ...prev, [index]: res.filePath! }));
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export file.');
    } finally {
      setDownloadingIndex(null);
    }
  };

  const handleDownloadAll = async () => {
    if (!window.solsticeAPI?.pdfSaveFilesToFolder) return;
    setIsExportingAll(true);
    setError(null);
    try {
      const exportList = files
        .filter((f) => f.data && f.data.length > 0)
        .map((f) => ({ fileName: f.fileName, data: f.data! }));

      const res = await window.solsticeAPI.pdfSaveFilesToFolder({ files: exportList });
      if (res.success && res.folderPath) {
        setSavedFolder(res.folderPath);
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export files to folder.');
    } finally {
      setIsExportingAll(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-[#f6f8fb] dark:bg-[#1b1b1e] p-6 sm:p-10 overflow-y-auto animate-in fade-in duration-200">
      <div className="w-full max-w-2xl rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_14px_34px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.48)] p-7 text-center">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-2">
          <Check className="w-3.5 h-3.5 stroke-[2.25]" />
          <span>Split into {files.length} {files.length === 1 ? 'PDF' : 'PDFs'}</span>
        </div>

        <h3 className="text-lg font-semibold text-on-surface tracking-[-0.02em]">
          Your split files are ready
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
          Save all files into a folder at once, or open and export individual parts below.
        </p>

        {error && (
          <div className="mt-4 p-2.5 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="mt-5">
          <button
            type="button"
            onClick={handleDownloadAll}
            disabled={isExportingAll}
            className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
          >
            {isExportingAll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FolderArchive className="w-3.5 h-3.5" />
            )}
            <span>Save All {files.length} PDFs to Folder</span>
          </button>

          {savedFolder && (
            <div className="mt-2.5 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-slate-600 dark:text-[#c4c4d0]">
              <span className="truncate text-[11px]">Saved to {savedFolder}</span>
              <button
                type="button"
                onClick={() => window.solsticeAPI?.revealInFolder?.(savedFolder)}
                className="text-xs font-medium text-on-surface hover:underline shrink-0 inline-flex items-center gap-1 cursor-pointer"
              >
                <FolderOpen className="w-3 h-3" />
                <span>Show</span>
              </button>
            </div>
          )}
        </div>

        {/* Output Files List */}
        <div className="mt-5 space-y-2 max-h-72 overflow-y-auto pr-1 text-left custom-scrollbar">
          {files.map((file, idx) => (
            <div
              key={`${file.fileName}-${idx}`}
              className="flex items-center justify-between p-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <PdfPageThumb
                  filePath={file.filePath}
                  fileName={file.fileName}
                  lastModified={file.data?.byteLength || idx + 1}
                  variant="mini"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-on-surface truncate" title={file.fileName}>
                    {file.fileName}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    {file.pageCount} {file.pageCount === 1 ? 'page' : 'pages'} · {formatSize(file.fileSize)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadSingle(file, idx)}
                  disabled={downloadingIndex === idx}
                  className="h-8 px-2.5 rounded-xl bg-surface-container-lowest dark:bg-[#313138] border border-outline-variant/25 dark:border-transparent text-xs font-medium text-on-surface hover:bg-white dark:hover:bg-[#3b3b44] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  {downloadingIndex === idx ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Download className="w-3 h-3 text-slate-500" />
                  )}
                  <span>{downloadedPaths[idx] ? 'Saved' : 'Export'}</span>
                </button>

                {file.data && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenDocument(file.filePath, file.data!, file.fileName)
                    }
                    className="h-8 px-2.5 rounded-xl bg-surface-container-lowest dark:bg-[#313138] border border-outline-variant/25 dark:border-transparent text-xs font-medium text-on-surface hover:bg-white dark:hover:bg-[#3b3b44] inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3 h-3 text-slate-500" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onReset}
          className="mt-5 text-xs font-medium text-slate-400 hover:text-on-surface inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Split another PDF</span>
        </button>
      </div>
    </div>
  );
};
