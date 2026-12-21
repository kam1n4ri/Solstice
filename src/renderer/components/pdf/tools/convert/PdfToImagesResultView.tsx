import React from 'react';
import { Check, Download, FolderOpen, Loader2, RotateCcw } from 'lucide-react';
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

/** Hub-matched rendered-images gallery view with batch folder save and individual export. */
export const PdfToImagesResultView: React.FC<PdfToImagesResultViewProps> = ({
  images,
  isProcessing,
  savedFolder,
  onSaveAll,
  onDownloadSingle,
  onReset,
}) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center bg-[#f6f8fb] dark:bg-[#1b1b1e] p-6 sm:p-10 overflow-y-auto animate-in fade-in duration-200">
      <div className="w-full max-w-3xl rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_14px_34px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.48)] p-7 text-center">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 mb-2">
          <Check className="w-3.5 h-3.5 stroke-[2.25]" />
          <span>{images.length} {images.length === 1 ? 'image' : 'images'} ready</span>
        </div>

        <h3 className="text-lg font-semibold text-on-surface tracking-[-0.02em]">
          Pages exported as images
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
          Save every image into a folder or export individual pages below.
        </p>

        <div className="max-w-md mx-auto mt-5">
          <button
            type="button"
            onClick={onSaveAll}
            disabled={isProcessing}
            className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-[0.99]"
          >
            {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>Save All {images.length} Images to Folder</span>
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

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-72 overflow-y-auto p-3 rounded-2xl bg-[#f6f8fb] dark:bg-[#1c1c20] custom-scrollbar">
          {images.map((img) => (
            <div
              key={img.pageNumber}
              className="flex flex-col items-center bg-surface-container-lowest dark:bg-[#252529] p-2 rounded-xl border border-slate-900/[0.06] dark:border-transparent"
            >
              <div className="w-full h-28 rounded-lg bg-[#f6f8fb] dark:bg-[#1c1c20] overflow-hidden flex items-center justify-center mb-2">
                <img
                  src={img.thumbUrl || img.dataUrl}
                  alt={img.fileName}
                  decoding="async"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <span className="text-[10.5px] font-mono text-slate-500 dark:text-[#9696a2] truncate w-full text-center mb-1.5">
                {img.fileName}
              </span>
              <button
                type="button"
                onClick={() => onDownloadSingle(img)}
                className="w-full h-7 rounded-lg bg-[#f6f8fb] dark:bg-[#313138] hover:bg-slate-900/[0.06] dark:hover:bg-[#3b3b44] text-[11px] font-medium text-on-surface inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
              >
                <Download className="w-3 h-3 text-slate-500" />
                <span>Save</span>
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onReset}
          className="mt-5 text-xs font-medium text-slate-400 hover:text-on-surface inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Convert another PDF</span>
        </button>
      </div>
    </div>
  );
};
