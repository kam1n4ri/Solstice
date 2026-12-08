import React, { useState } from 'react';
import { FolderOpen, FileText, Loader2, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PdfDropHeroProps {
  onOpenFile: () => void;
  onCreateBlank: () => void;
  onDropFiles?: (files: FileList) => void;
  isOpening?: boolean;
}

/** Matte dusty-blush PDF studio hero matching Hub's SpinRing palette with borderless controls. */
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
        style={{
          backgroundImage: isDragOver
            ? 'linear-gradient(155deg, #fae8ee 0%, #f7d6e0 55%, #f0c2d0 100%)'
            : 'linear-gradient(155deg, #fdf0f3 0%, #fae0e7 48%, #f5ced9 82%, #eebcc9 100%)',
        }}
        className={cn(
          'group relative w-full rounded-2xl overflow-hidden transition-all duration-200',
          'shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_30px_-14px_rgba(15,23,42,0.10)]',
          isDragOver && 'scale-[0.996]'
        )}
      >
        {/* Subtle diagonal matte highlight matching Hub's studio cards */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(20deg, rgba(255,255,255,0.42) 0%, transparent 48%)',
          }}
        />

        <div className="relative z-10 flex flex-col md:flex-row items-stretch justify-between gap-6 px-7 py-6 sm:px-8 sm:py-7">
          {/* Left Copy & Borderless Actions */}
          <div className="flex-1 flex flex-col justify-center items-start text-left max-w-md">
            <h2 className="text-[20px] sm:text-[22px] font-semibold text-[#141416] tracking-[-0.02em] leading-snug">
              {isDragOver ? 'Release to open PDF' : 'Read & shape PDFs offline'}
            </h2>

            <p className="text-xs text-[#141416]/65 mt-1.5 leading-relaxed">
              Drop any PDF here or pick a file from disk. Everything opens as a safe working copy so your originals stay untouched.
            </p>

            <div className="flex items-center gap-2.5 mt-5 flex-wrap">
              <button
                type="button"
                onClick={onOpenFile}
                disabled={isOpening}
                className="h-9 px-4 rounded-xl bg-white/92 hover:bg-white text-[#141416] shadow-[0_2px_8px_rgba(15,23,42,0.06)] active:scale-[0.98] text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {isOpening ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                ) : (
                  <FolderOpen className="w-3.5 h-3.5 text-slate-600" />
                )}
                <span>Open PDF</span>
              </button>

              <button
                type="button"
                onClick={onCreateBlank}
                className="h-9 px-4 rounded-xl bg-white/45 hover:bg-white/75 text-[#141416] text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
              >
                <FileText className="w-3.5 h-3.5 text-slate-600" />
                <span>New Blank Note</span>
              </button>
            </div>
          </div>

          {/* Right Layered Document Stage */}
          <div className="hidden md:flex items-center justify-center shrink-0 w-52 lg:w-60 relative">
            {isDragOver ? (
              <div className="w-full h-36 rounded-2xl bg-white/45 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-[#141416]/75 animate-in fade-in duration-150">
                <UploadCloud className="w-6 h-6 stroke-[1.75]" />
                <span className="text-xs font-medium">Drop PDF to open</span>
              </div>
            ) : (
              <div className="relative w-40 h-36 flex items-center justify-center">
                {/* Back sheet */}
                <div className="absolute -rotate-6 -translate-x-4 h-28 w-[84px] rounded-xl bg-white/75 shadow-[0_4px_14px_-6px_rgba(15,23,42,0.10)] transition-transform duration-300 group-hover:-rotate-10 group-hover:-translate-x-5" />

                {/* Front primary sheet */}
                <div className="relative z-10 h-[120px] w-[92px] rounded-xl bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.16)] p-3 flex flex-col justify-between transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5">
                  <div className="space-y-2">
                    <div className="h-1.5 w-8 rounded-full bg-[#e6a4b7]" />
                    <div className="space-y-1.5">
                      <div className="h-1.5 w-full rounded-full bg-slate-200/85" />
                      <div className="h-1.5 w-5/6 rounded-full bg-slate-200/65" />
                      <div className="h-3 w-full rounded-md bg-[#fae6ec]" />
                      <div className="h-1.5 w-3/4 rounded-full bg-slate-200/60" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="h-1.5 w-6 rounded-full bg-slate-200/70" />
                    <span className="text-[9px] font-mono text-slate-300">01</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
