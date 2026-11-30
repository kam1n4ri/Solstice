import React from 'react';
import { FolderOpen, Loader2, Image as ImageIcon } from 'lucide-react';

interface PdfToImagesConfigCardProps {
  fileName: string;
  totalPages: number;
  format: 'png' | 'jpeg';
  setFormat: (fmt: 'png' | 'jpeg') => void;
  scaleFactor: number;
  setScaleFactor: (factor: number) => void;
  isProcessing: boolean;
  progressMsg: string;
  error: string | null;
  onSelectPdf: () => void;
  onConvert: () => void;
}

export const PdfToImagesConfigCard: React.FC<PdfToImagesConfigCardProps> = ({
  fileName,
  totalPages,
  format,
  setFormat,
  scaleFactor,
  setScaleFactor,
  isProcessing,
  progressMsg,
  error,
  onSelectPdf,
  onConvert,
}) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-xl bg-surface-container-lowest rounded-3xl border border-outline-variant/25 p-8 shadow-sm flex flex-col text-center items-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-50/85 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-600 dark:text-rose-300 flex items-center justify-center mb-4">
          <ImageIcon className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-on-surface">{fileName}</h3>
        <p className="text-xs text-on-surface-variant mt-1">
          Ready to render all <span className="font-semibold text-on-surface">{totalPages} pages</span> to graphics.
        </p>

        <button
          onClick={onSelectPdf}
          className="mt-2 text-xs font-semibold text-on-surface-variant hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 cursor-pointer transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Change PDF</span>
        </button>

        {/* Settings */}
        <div className="w-full grid grid-cols-2 gap-4 mt-6 text-left">
          <div className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25">
            <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">Image Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'png' | 'jpeg')}
              className="w-full px-2.5 py-1.5 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-xs font-medium text-on-surface focus:outline-none focus:border-rose-300/70"
            >
              <option value="png">PNG (Lossless &amp; Crisp)</option>
              <option value="jpeg">JPEG (Compressed)</option>
            </select>
          </div>

          <div className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25">
            <label className="text-[11px] font-semibold text-on-surface-variant block mb-1">Resolution &amp; Scale</label>
            <select
              value={scaleFactor}
              onChange={(e) => setScaleFactor(parseFloat(e.target.value))}
              className="w-full px-2.5 py-1.5 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-xs font-medium text-on-surface focus:outline-none focus:border-rose-300/70"
            >
              <option value={1.5}>Standard Quality (150 DPI)</option>
              <option value={2.0}>High-DPI 2x (300 DPI)</option>
              <option value={3.0}>Ultra-DPI 3x (Print Quality)</option>
            </select>
          </div>
        </div>

        {progressMsg && (
          <p className="text-xs text-rose-700 dark:text-rose-300 font-mono mt-4 animate-pulse">{progressMsg}</p>
        )}

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-300 bg-rose-50/90 dark:bg-rose-950/40 p-2.5 rounded-xl border border-rose-200/70 dark:border-rose-800/50 mt-4 text-left w-full">{error}</p>
        )}

        <button
          disabled={isProcessing}
          onClick={onConvert}
          className="w-full mt-6 py-3 px-5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/45 border border-rose-200/70 dark:border-rose-800/50 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 font-semibold text-xs tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
          <span>{isProcessing ? 'Converting Pages...' : `Convert All ${totalPages} Pages to ${format.toUpperCase()}`}</span>
        </button>
      </div>
    </div>
  );
};
