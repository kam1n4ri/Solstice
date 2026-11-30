import React from 'react';
import { Loader2 } from 'lucide-react';
import { FitMode, Orientation } from './PdfConvertTypes';

interface PdfImagesToPdfFooterProps {
  fitMode: FitMode;
  setFitMode: (mode: FitMode) => void;
  orientation: Orientation;
  setOrientation: (o: Orientation) => void;
  margin: number;
  setMargin: (m: number) => void;
  outputName: string;
  setOutputName: (name: string) => void;
  error: string | null;
  imageCount: number;
  isProcessing: boolean;
  onConvert: () => void;
}

export const PdfImagesToPdfFooter: React.FC<PdfImagesToPdfFooterProps> = ({
  fitMode,
  setFitMode,
  orientation,
  setOrientation,
  margin,
  setMargin,
  outputName,
  setOutputName,
  error,
  imageCount,
  isProcessing,
  onConvert,
}) => {
  return (
    <footer className="h-18 px-8 border-t border-outline-variant/20 bg-surface-container-lowest/95 backdrop-blur-md flex items-center justify-between flex-shrink-0 gap-4">
      <div className="flex items-center gap-3 text-xs">
        <div>
          <label className="text-[10px] font-semibold text-on-surface-variant block">Page Sizing</label>
          <select
            value={fitMode}
            onChange={(e) => setFitMode(e.target.value as FitMode)}
            className="mt-0.5 px-2.5 py-1 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs text-on-surface focus:outline-none focus:border-rose-300/70"
          >
            <option value="a4-contain">Standard A4</option>
            <option value="original">Original Image Size</option>
          </select>
        </div>

        <div>
          <label className="text-[10px] font-semibold text-on-surface-variant block">Orientation</label>
          <select
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as Orientation)}
            className="mt-0.5 px-2.5 py-1 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs text-on-surface focus:outline-none focus:border-rose-300/70"
          >
            <option value="auto">Auto Match</option>
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </select>
        </div>

        <div>
          <label className="text-[10px] font-semibold text-on-surface-variant block">Margins</label>
          <select
            value={margin}
            onChange={(e) => setMargin(parseInt(e.target.value, 10))}
            className="mt-0.5 px-2.5 py-1 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs text-on-surface focus:outline-none focus:border-rose-300/70"
          >
            <option value={0}>Borderless (0pt)</option>
            <option value={18}>Standard (18pt)</option>
            <option value={36}>Generous (36pt)</option>
          </select>
        </div>

        <div className="max-w-xs">
          <label className="text-[10px] font-semibold text-on-surface-variant block">Output Name</label>
          <input
            type="text"
            value={outputName}
            onChange={(e) => setOutputName(e.target.value)}
            className="mt-0.5 px-3 py-1 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs text-on-surface focus:outline-none focus:border-rose-300/70"
          />
        </div>
      </div>

      {error && (
        <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50/90 dark:bg-rose-950/40 px-3 py-1.5 rounded-xl border border-rose-200/70 dark:border-rose-800/50 truncate max-w-xs">
          {error}
        </p>
      )}

      <button
        disabled={imageCount === 0 || isProcessing}
        onClick={onConvert}
        className="px-6 py-2.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/45 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 border border-rose-200/70 dark:border-rose-800/50 font-semibold text-xs tracking-wide transition-all flex items-center gap-2 cursor-pointer disabled:opacity-40"
      >
        {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        <span>{isProcessing ? 'Generating PDF...' : `Convert ${imageCount} Images`}</span>
      </button>
    </footer>
  );
};
