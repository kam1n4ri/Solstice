import React from 'react';
import { CheckCircle2, Download, FolderCheck, RotateCcw, ArrowLeft, Loader2 } from 'lucide-react';
import { RenderedPageImage } from './PdfConvertTypes';

interface PdfToImagesResultViewProps {
  images: RenderedPageImage[];
  isProcessing: boolean;
  savedFolder: string | null;
  onSaveAll: () => void;
  onDownloadSingle: (img: RenderedPageImage) => void;
  onReset: () => void;
  onClose: () => void;
}

export const PdfToImagesResultView: React.FC<PdfToImagesResultViewProps> = ({
  images,
  isProcessing,
  savedFolder,
  onSaveAll,
  onDownloadSingle,
  onReset,
  onClose,
}) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto animate-in fade-in-50 duration-200">
      <div className="w-full max-w-3xl bg-surface-container-lowest rounded-3xl border border-outline-variant/25 p-8 shadow-sm flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-3xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mb-4">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-on-surface tracking-tight">PDF Pages Rendered as Images!</h3>
        <p className="text-xs text-on-surface-variant mt-1">
          Successfully generated <span className="font-semibold text-on-surface">{images.length}</span> high-resolution images.
        </p>

        {/* Download All Button */}
        <div className="w-full max-w-md mt-6">
          <button
            onClick={onSaveAll}
            disabled={isProcessing}
            className="w-full py-3 px-5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/45 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 border border-rose-200/70 dark:border-rose-800/50 font-semibold text-xs tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>Save All {images.length} Images to Folder</span>
          </button>

          {savedFolder && (
            <div className="mt-2.5 flex items-center justify-between p-2.5 px-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200/60 dark:border-emerald-800/40 text-xs text-emerald-800 dark:text-emerald-300">
              <span className="truncate pr-2 text-[11px]">Saved to {savedFolder}</span>
              <button
                onClick={() => window.solsticeAPI?.revealInFolder?.(savedFolder)}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1 flex-shrink-0 cursor-pointer"
              >
                <FolderCheck className="w-3.5 h-3.5" />
                <span>Show folder</span>
              </button>
            </div>
          )}
        </div>

        {/* Rendered Images Grid */}
        <div className="w-full mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-h-72 overflow-y-auto p-2 border rounded-2xl border-outline-variant/20 bg-surface-container-low/60 custom-scrollbar">
          {images.map((img) => (
            <div key={img.pageNumber} className="flex flex-col items-center bg-surface-container-lowest p-2 rounded-xl border border-outline-variant/25 group">
              <div className="w-full h-32 rounded-lg bg-surface-container overflow-hidden flex items-center justify-center mb-1.5">
                <img src={img.dataUrl} alt={img.fileName} className="max-w-full max-h-full object-contain" />
              </div>
              <span className="text-[10px] font-mono font-medium text-on-surface-variant truncate w-full text-center">{img.fileName}</span>
              <button
                onClick={() => onDownloadSingle(img)}
                className="mt-1.5 w-full py-1 rounded-lg border border-outline-variant/25 hover:bg-surface-container text-[10px] font-semibold text-on-surface flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3 text-rose-500 dark:text-rose-400" />
                <span>Save</span>
              </button>
            </div>
          ))}
        </div>

        {/* Bottom Actions */}
        <div className="w-full mt-6 pt-4 border-t border-outline-variant/15 flex items-center justify-between">
          <button onClick={onClose} className="text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors flex items-center gap-1.5 cursor-pointer">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Tools</span>
          </button>
          <button
            onClick={onReset}
            className="text-xs font-semibold text-on-surface hover:text-rose-600 dark:hover:text-rose-400 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Convert Another PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
};
