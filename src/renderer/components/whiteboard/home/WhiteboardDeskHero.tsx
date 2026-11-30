import React, { useState } from 'react';
import { FolderOpen, PenTool, Plus } from 'lucide-react';

interface WhiteboardDeskHeroProps {
  onCreateBlank: () => void;
  onOpenFromFile: (file?: File) => void;
  onBrowseNative?: () => void;
}

export const WhiteboardDeskHero: React.FC<WhiteboardDeskHeroProps> = ({
  onCreateBlank,
  onOpenFromFile,
  onBrowseNative,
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
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onOpenFromFile(file);
    }
  };

  return (
    <section className="w-full pt-4 pb-9 select-none">
      {/* Clean Single Headline — Same Font Scale for Crisp Baseline Alignment */}
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-semibold text-on-surface tracking-tight leading-snug">
          Where ideas take{' '}
          <span className="relative inline-block text-amber-700/90 dark:text-amber-300">
            shape.
            <svg
              className="absolute -bottom-1 left-0 w-full h-2 text-amber-400/75 dark:text-amber-400/60 pointer-events-none"
              viewBox="0 0 120 10"
              fill="none"
              preserveAspectRatio="none"
            >
              <path
                d="M 2 7 C 35 2, 85 2, 118 6"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </h1>
      </div>

      {/* Primary Action Tiles */}
      <div className="flex flex-col sm:flex-row items-stretch gap-3 max-w-2xl">
        {/* New Board */}
        <button
          type="button"
          onClick={onCreateBlank}
          className="flex-1 bg-amber-50/70 dark:bg-amber-950/35 hover:bg-amber-100/75 dark:hover:bg-amber-900/45 active:scale-[0.98] border border-amber-200/70 dark:border-amber-800/50 rounded-2xl px-5 py-3.5 flex items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 cursor-pointer text-amber-900 dark:text-amber-200 group text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-100/85 dark:bg-amber-900/55 border border-amber-200/60 dark:border-amber-700/45 flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-300">
              <PenTool className="w-[18px] h-[18px] stroke-[2]" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold leading-tight">New Board</span>
              <span className="text-[11px] font-medium text-amber-800/70 dark:text-amber-300/75 leading-tight mt-0.5">
                Start from blank paper
              </span>
            </div>
          </div>
          <Plus className="w-[18px] h-[18px] text-amber-700/80 dark:text-amber-300/80 stroke-[2.2] group-hover:rotate-90 transition-transform duration-200 shrink-0" />
        </button>

        {/* Drop or Browse */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            if (onBrowseNative) {
              onBrowseNative();
            } else {
              onOpenFromFile();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (onBrowseNative) onBrowseNative();
              else onOpenFromFile();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex-1 bg-surface-container-low/75 hover:bg-surface-container-lowest active:scale-[0.98] border-2 border-dashed rounded-2xl px-5 py-3.5 flex items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 cursor-pointer text-on-surface group focus:outline-none focus:ring-2 focus:ring-amber-300/60 ${
            isDragOver
              ? 'border-amber-400/80 dark:border-amber-600/70 bg-amber-50/40 dark:bg-amber-950/30 scale-[1.01]'
              : 'border-outline-variant/45 hover:border-amber-300/80 dark:hover:border-amber-700/60 hover:bg-amber-50/20 dark:hover:bg-amber-950/20'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-surface-container border border-outline-variant/25 flex items-center justify-center shrink-0 text-on-surface-variant">
              <FolderOpen className="w-[18px] h-[18px]" />
            </div>
            <div className="flex flex-col text-left min-w-0">
              <span className="text-sm font-semibold text-on-surface leading-tight">
                Drop or browse
              </span>
              <span className="text-[11px] font-medium text-outline leading-tight mt-0.5">
                .excalidraw, .tldr or .json
              </span>
            </div>
          </div>
          <Plus className="w-[18px] h-[18px] text-outline stroke-[2.2] group-hover:text-on-surface transition-colors shrink-0" />
        </div>
      </div>
    </section>
  );
};
