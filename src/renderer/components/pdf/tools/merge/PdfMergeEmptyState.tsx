import React, { useState } from 'react';
import { Layers, Plus, ShieldCheck, Zap, ArrowUpDown } from 'lucide-react';

interface PdfMergeEmptyStateProps {
  onSelectFiles: () => void;
  onDropFiles: (files: FileList) => void;
}

export const PdfMergeEmptyState: React.FC<PdfMergeEmptyStateProps> = ({
  onSelectFiles,
  onDropFiles,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={onSelectFiles}
        className={`w-full max-w-2xl border-2 border-dashed rounded-3xl p-12 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${
          isDragOver
            ? 'border-rose-400 bg-rose-50/40 dark:bg-rose-950/30 scale-[1.01]'
            : 'border-outline-variant/40 bg-surface-container-lowest/80 hover:border-rose-300/70 dark:hover:border-rose-700/60 hover:bg-rose-50/20 dark:hover:bg-rose-950/20'
        }`}
      >
        <div className="w-16 h-16 rounded-3xl bg-rose-50/85 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 text-rose-600 dark:text-rose-300 flex items-center justify-center mb-4">
          <Layers className="w-8 h-8" />
        </div>

        <h3 className="text-lg font-bold text-on-surface">Select PDF Files to Merge</h3>
        <p className="text-xs text-on-surface-variant mt-1.5 max-w-md">
          Drag and drop PDF documents here, or click the button below to browse from your computer.
        </p>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectFiles();
          }}
          className="mt-6 px-6 py-2.5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/45 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 border border-rose-200/70 dark:border-rose-800/50 text-rose-700 dark:text-rose-200 font-semibold text-xs tracking-wide transition-all flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Select PDF Files</span>
        </button>

        {/* Feature Pills */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-8 pt-6 border-t border-outline-variant/20 text-[11px] text-on-surface-variant">
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>Drag &amp; drop reordering</span>
          </div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>100% offline &amp; secure</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>Lossless page merging</span>
          </div>
        </div>
      </div>
    </div>
  );
};
