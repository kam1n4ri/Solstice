import React, { useState } from 'react';
import { UploadCloud, FolderOpen, FileText, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PdfDropHeroProps {
  onOpenFile: () => void;
  onCreateBlank: () => void;
  onDropFiles?: (files: FileList) => void;
  isOpening?: boolean;
}

export const PdfDropHero: React.FC<PdfDropHeroProps> = ({
  onOpenFile,
  onCreateBlank,
  onDropFiles,
  isOpening = false,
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
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && onDropFiles) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  return (
    <section className="w-full mb-8 select-none">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'w-full rounded-2xl border border-dashed p-7 sm:p-9 flex flex-col items-center justify-center text-center transition-all duration-150',
          isDragOver
            ? 'bg-rose-50/70 dark:bg-rose-950/35 border-rose-300 dark:border-rose-700 ring-4 ring-rose-200/30 dark:ring-rose-900/30'
            : 'bg-surface-container-low/45 dark:bg-surface-container/40 border-outline-variant/40 dark:border-white/[0.12]'
        )}
      >
        <div className="w-11 h-11 rounded-2xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-800/40 flex items-center justify-center text-rose-600/90 dark:text-rose-300 mb-3">
          {isOpening ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <UploadCloud className="w-5 h-5 stroke-[1.9]" />
          )}
        </div>

        <h2 className="text-sm sm:text-base font-semibold text-on-surface tracking-tight">
          Drop a PDF here, or browse your files
        </h2>

        <p className="text-xs text-outline mt-1 max-w-md">
          Open to read, highlight, sign, or reorganize pages offline
        </p>

        <div className="flex items-center justify-center gap-2.5 mt-5 flex-wrap">
          <button
            type="button"
            onClick={onOpenFile}
            className="px-4 py-2 rounded-full bg-rose-50/85 dark:bg-rose-950/40 hover:bg-rose-100/85 dark:hover:bg-rose-900/50 text-rose-700/90 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50 active:scale-[0.98] text-xs font-medium flex items-center gap-2 transition-all cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Browse Files</span>
          </button>

          <button
            type="button"
            onClick={onCreateBlank}
            className="px-4 py-2 rounded-full bg-surface-container-lowest dark:bg-surface-container/80 hover:bg-surface-container dark:hover:bg-surface-container-high border border-outline-variant/30 dark:border-white/[0.09] text-on-surface-variant hover:text-on-surface text-xs font-medium flex items-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
          >
            <FileText className="w-3.5 h-3.5 text-outline" />
            <span>New Blank Note</span>
          </button>
        </div>
      </div>
    </section>
  );
};
