import React, { useState } from 'react';
import { FolderOpen, Loader2, Plus, UploadCloud } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DocsHeroCardProps {
  onNewDocument: () => void;
  onOpenFile: () => void;
  onDropFiles?: (files: FileList) => void;
  isPreparing?: boolean;
  preparingBlank?: boolean;
}

/** Matte soft-blue Docs studio hero matching Hub's SpinRing palette with borderless controls. */
export const DocsHeroCard: React.FC<DocsHeroCardProps> = ({
  onNewDocument,
  onOpenFile,
  onDropFiles,
  isPreparing = false,
  preparingBlank = false,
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
          'group relative w-full rounded-2xl overflow-hidden transition-all duration-200',
          'shadow-[0_1px_3px_rgba(15,23,42,0.04),0_12px_30px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_18px_46px_-12px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.12)] dark:border dark:border-white/[0.09]',
          isDragOver
            ? 'scale-[0.996] bg-[linear-gradient(155deg,#e3effd_0%,#cfe2fa_55%,#b8d2f4_100%)] dark:bg-[radial-gradient(110%_90%_at_18%_-15%,rgba(96,165,250,0.28),transparent_62%),linear-gradient(165deg,#1b1d24_0%,#121318_100%)]'
            : 'bg-[linear-gradient(155deg,#edf4fd_0%,#dfebfb_48%,#cedff8_82%,#bfd4f5_100%)] dark:bg-[radial-gradient(110%_90%_at_18%_-15%,rgba(96,165,250,0.20),transparent_62%),radial-gradient(70%_60%_at_92%_105%,rgba(96,165,250,0.10),transparent_62%),linear-gradient(165deg,#181a21_0%,#111217_100%)]'
        )}
      >
        {/* Top luminous hairline rim in Dark Mode */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden dark:block absolute inset-x-8 top-0 h-px"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(147,197,253,0.65) 50%, transparent 100%)',
          }}
        />
        {/* Subtle diagonal matte highlight matching Hub's studio cards */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 dark:opacity-15"
          style={{
            background:
              'linear-gradient(20deg, rgba(255,255,255,0.44) 0%, transparent 48%)',
          }}
        />

        <div className="relative z-10 flex flex-col md:flex-row items-stretch justify-between gap-6 px-7 py-6 sm:px-8 sm:py-7">
          {/* Left Copy & Borderless Actions */}
          <div className="flex-1 flex flex-col justify-center items-start text-left max-w-md">
            <h2 className="text-[20px] sm:text-[22px] font-semibold text-[#141416] dark:text-[#f5f5f7] tracking-[-0.02em] leading-snug">
              {isDragOver ? 'Release to open document' : 'Write calmly, completely offline'}
            </h2>

            <p className="text-xs text-[#141416]/65 dark:text-[#f5f5f7]/68 mt-1.5 leading-relaxed">
              Start a clean page or drop a Word, Markdown, HTML, or text file here. Originals stay safe while Solstice auto-saves your working copy.
            </p>

            <div className="flex items-center gap-2.5 mt-5 flex-wrap">
              <button
                type="button"
                onClick={onNewDocument}
                disabled={isPreparing}
                className="h-9 px-4 rounded-xl bg-white/92 hover:bg-white dark:bg-[#f5f5f7] dark:hover:bg-white text-[#141416] shadow-[0_2px_8px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.4)] active:scale-[0.98] text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {preparingBlank ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600" />
                ) : (
                  <Plus className="w-3.5 h-3.5 text-slate-700" />
                )}
                <span>{preparingBlank ? 'Creating...' : 'New Document'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenFile}
                disabled={isPreparing}
                title="Open file from computer (Ctrl+O)"
                className="h-9 px-4 rounded-xl bg-white/45 hover:bg-white/75 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-[#141416] dark:text-[#f5f5f7] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] text-xs font-medium inline-flex items-center gap-2 transition-all cursor-pointer active:scale-[0.98] disabled:opacity-60"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                <span>Open File</span>
              </button>
            </div>
          </div>

          {/* Right Layered Document Stage */}
          <div className="hidden md:flex items-center justify-center shrink-0 w-52 lg:w-60 relative">
            {isDragOver ? (
              <div className="w-full h-36 rounded-2xl bg-white/45 dark:bg-white/[0.08] backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-[#141416]/75 dark:text-[#f5f5f7]/85 animate-in fade-in duration-150">
                <UploadCloud className="w-6 h-6 stroke-[1.75]" />
                <span className="text-xs font-medium">Drop document to open</span>
              </div>
            ) : (
              <div className="relative w-40 h-36 flex items-center justify-center">
                {/* Back sheet */}
                <div className="absolute -rotate-6 -translate-x-4 h-28 w-[84px] rounded-xl bg-white/75 dark:bg-[#d5d8e0]/80 shadow-[0_4px_14px_-6px_rgba(15,23,42,0.10)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.6)] transition-transform duration-300 group-hover:-rotate-10 group-hover:-translate-x-5" />

                {/* Front primary sheet */}
                <div className="relative z-10 h-[120px] w-[92px] rounded-xl bg-white dark:bg-[#e8eaef] shadow-[0_12px_28px_-10px_rgba(15,23,42,0.16)] dark:shadow-[0_16px_32px_-8px_rgba(0,0,0,0.75)] p-3 flex flex-col justify-between transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5">
                  <div className="space-y-2">
                    <div className="h-2 w-11 rounded-full bg-[#9bbef0] dark:bg-[#5c8bd6]" />
                    <div className="space-y-1.5 pt-0.5">
                      <div className="h-1.5 w-full rounded-full bg-slate-200/90 dark:bg-slate-400/45" />
                      <div className="h-1.5 w-5/6 rounded-full bg-slate-200/70 dark:bg-slate-400/35" />
                      <div className="h-1.5 w-4/5 rounded-full bg-slate-200/60 dark:bg-slate-400/30" />
                    </div>
                    <div className="space-y-1.5 pt-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-400/40" />
                      <div className="h-1.5 w-3/4 rounded-full bg-slate-200/60 dark:bg-slate-400/30" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div className="h-1.5 w-6 rounded-full bg-[#d3e4fb] dark:bg-[#9bbef0]" />
                    <span className="text-[9px] font-mono text-slate-300 dark:text-slate-500">Aa</span>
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
