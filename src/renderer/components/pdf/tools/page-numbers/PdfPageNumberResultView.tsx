import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  FolderCheck,
  RotateCcw,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { PageNumberResultData } from './PdfPageNumberTypes';

interface PdfPageNumberResultViewProps {
  result: PageNumberResultData;
  onReset: () => void;
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
}

export const PdfPageNumberResultView: React.FC<PdfPageNumberResultViewProps> = ({
  result,
  onReset,
  onClose,
  onOpenDocument,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [downloadedPath, setDownloadedPath] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const formatSize = (bytes?: number): string => {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDownload = async () => {
    if (!window.solsticeAPI?.pdfExportFile) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const res = await window.solsticeAPI.pdfExportFile({
        data: result.data,
        defaultName: result.fileName,
      });
      if (res.success && res.filePath) {
        setDownloadedPath(res.filePath);
      } else if (!res.canceled && res.error) {
        setExportError(res.error);
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to download PDF.');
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

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 animate-in fade-in-50 duration-200">
      <div className="w-full max-w-lg bg-surface-container-lowest rounded-3xl border border-outline-variant/25 p-8 shadow-sm flex flex-col items-center text-center">
        {/* Success Icon Badge */}
        <div className="w-16 h-16 rounded-3xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mb-4">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <h3 className="text-xl font-bold text-on-surface tracking-tight">Page Numbers Added Successfully!</h3>
        <p className="text-xs text-on-surface-variant mt-1 max-w-sm">
          Your document pages have been stamped with clean standardized numbering.
        </p>

        {/* Document Details Card */}
        <div className="w-full mt-6 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 flex items-center justify-between text-left">
          <div className="flex items-center gap-3 min-w-0 pr-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50/85 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 flex items-center justify-center flex-shrink-0 text-rose-500 dark:text-rose-300">
              <FileText className="w-5 h-5" />
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold text-on-surface truncate" title={result.fileName}>
                {result.fileName}
              </p>
              <p className="text-[11px] text-on-surface-variant mt-0.5">
                {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'} • {formatSize(result.fileSize)}
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/50 text-[10px] font-semibold flex-shrink-0">
            Ready
          </span>
        </div>

        {exportError && (
          <div className="w-full mt-3 p-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-xs text-rose-600 dark:text-rose-300 text-left">
            {exportError}
          </div>
        )}

        {/* Primary Download Button */}
        <div className="w-full mt-6 flex flex-col gap-2.5">
          <button
            onClick={handleDownload}
            disabled={isExporting}
            className="w-full py-3 px-5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/45 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 border border-rose-200/70 dark:border-rose-800/50 font-semibold text-xs tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{downloadedPath ? 'Download Again' : 'Download Numbered PDF'}</span>
          </button>

          {downloadedPath && (
            <div className="flex items-center justify-between p-2.5 px-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/60 dark:border-emerald-800/40 text-xs text-emerald-800 dark:text-emerald-300">
              <span className="truncate pr-2 text-[11px]">Saved to {downloadedPath}</span>
              <button
                onClick={handleReveal}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1 flex-shrink-0 cursor-pointer"
              >
                <FolderCheck className="w-3.5 h-3.5" />
                <span>Show in folder</span>
              </button>
            </div>
          )}
        </div>

        {/* Secondary Options */}
        <div className="w-full mt-3 pt-4 border-t border-outline-variant/15 flex items-center justify-center gap-2">
          <button
            onClick={() => onOpenDocument(downloadedPath || result.filePath, result.data, result.fileName)}
            className="px-4 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 hover:bg-surface-container text-on-surface text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-rose-500 dark:text-rose-300" />
            <span>Open in Reader</span>
          </button>

          <button
            onClick={handleReveal}
            className="px-4 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 hover:bg-surface-container text-on-surface text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <FolderCheck className="w-3.5 h-3.5 text-on-surface-variant" />
            <span>Reveal in Folder</span>
          </button>
        </div>

        {/* Footer Actions */}
        <div className="w-full mt-4 pt-4 border-t border-outline-variant/15 flex items-center justify-between">
          <button
            onClick={onClose}
            className="text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Tools</span>
          </button>

          <button
            onClick={onReset}
            className="text-xs font-semibold text-on-surface hover:text-rose-600 dark:hover:text-rose-400 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Number Another PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
