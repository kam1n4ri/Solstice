import React from 'react';
import { Plus, Image as ImageIcon, ShieldCheck, Zap, Layers } from 'lucide-react';

interface PdfImagesEmptyStateProps {
  onSelectImages: () => void;
}

export const PdfImagesEmptyState: React.FC<PdfImagesEmptyStateProps> = ({
  onSelectImages,
}) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <div
        onClick={onSelectImages}
        className="w-full max-w-2xl border-2 border-dashed border-outline-variant/40 bg-surface-container-lowest/80 hover:border-rose-300/70 dark:hover:border-rose-700/60 hover:bg-rose-50/20 dark:hover:bg-rose-950/20 rounded-3xl p-12 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200"
      >
        <div className="w-16 h-16 rounded-3xl bg-rose-50/85 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-600 dark:text-rose-300 flex items-center justify-center mb-4">
          <ImageIcon className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-on-surface">Select Images to Convert to PDF</h3>
        <p className="text-xs text-on-surface-variant mt-1.5 max-w-md">
          Drag and drop JPG, PNG, or WebP photos here, or click to browse from your computer.
        </p>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectImages();
          }}
          className="mt-6 px-6 py-2.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/45 border border-rose-200/70 dark:border-rose-800/50 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 font-semibold text-xs tracking-wide transition-all flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Select Images</span>
        </button>

        {/* Feature Pills */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-8 pt-6 border-t border-outline-variant/20 text-[11px] text-on-surface-variant">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>Drag &amp; drop reordering</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>100% offline &amp; secure</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>High-DPI vector PDF</span>
          </div>
        </div>
      </div>
    </div>
  );
};
