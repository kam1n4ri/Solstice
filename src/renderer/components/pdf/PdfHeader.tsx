import React from 'react';
import { ArrowLeft, Download, Folder } from 'lucide-react';
import { PdfToolsDropdown } from './PdfToolsDropdown';
import { cn } from '@/lib/utils';

interface PdfHeaderProps {
  title: string;
  onTitleChange: (newTitle: string) => void;
  onTitleCommit: (newTitle: string) => void;
  statusText?: string;
  filePath: string | null;
  onRevealFolder: () => void;
  onExport: () => void;
  onBackToHome: () => void;
  backTitle?: string;
  onOpenOrganize?: () => void;
  onOpenTool?: (toolId: string) => void;
  onOpenInDocs?: () => void;
  isOpeningInDocs?: boolean;
}

/** Calm monochrome Reader/Editor top bar with inline rename, Tools menu, and dusty-blush Export CTA. */
export const PdfHeader: React.FC<PdfHeaderProps> = ({
  title,
  onTitleChange,
  onTitleCommit,
  statusText = 'All changes saved',
  filePath,
  onRevealFolder,
  onExport,
  onBackToHome,
  backTitle = 'Return to PDF Home',
  onOpenOrganize,
  onOpenTool,
  onOpenInDocs,
  isOpeningInDocs = false,
}) => {
  const isError =
    statusText.toLowerCase().includes('error') || statusText.toLowerCase().includes('failed');

  return (
    <header className="h-[52px] border-b border-slate-900/[0.06] dark:border-white/[0.06] bg-surface-container-lowest dark:bg-[#232327] px-3.5 sm:px-5 flex items-center justify-between gap-4 shrink-0 select-none">
      {/* Left: Back, Solstice pdf brand, and Editable Title */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onBackToHome}
          className="h-8 w-8 rounded-xl text-slate-500 dark:text-slate-400 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-[0.96]"
          title={backTitle}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="hidden sm:flex items-baseline select-none shrink-0 px-1">
          <span className="text-[15px] font-bold tracking-tight text-on-surface">
            Solstice
          </span>
          <span className="font-caveat text-[19px] font-bold text-[#c26a85] dark:text-[#d88aa2] ml-1 lowercase leading-none">
            pdf
          </span>
        </div>

        <div className="hidden sm:block h-4 w-px bg-slate-900/[0.08] dark:bg-white/[0.08] mx-1 shrink-0" />

        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          onBlur={() => onTitleCommit(title)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          placeholder="Untitled document"
          className="bg-transparent hover:bg-[#f6f8fb] dark:hover:bg-[#2d2d33] focus:bg-[#f6f8fb] dark:focus:bg-[#1c1c1f] px-2.5 py-1 rounded-xl text-[13px] font-semibold text-on-surface focus:outline-none transition-colors w-40 sm:w-64 truncate"
          title="Click to rename document"
        />
      </div>

      {/* Right: Quiet Save Status, Reveal, Tools Dropdown & Dusty-Blush Export CTA */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <span
          className={cn(
            'hidden md:inline text-[11px] mr-1.5 shrink-0 transition-colors',
            isError ? 'text-rose-600 dark:text-rose-400 font-medium' : 'text-slate-400 dark:text-slate-500'
          )}
        >
          {statusText}
        </span>

        {filePath && (
          <button
            type="button"
            onClick={onRevealFolder}
            title={`Show in folder (${filePath})`}
            className="h-8 w-8 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-slate-500 dark:text-[#b4b4c0] hover:text-on-surface flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-[0.97]"
          >
            <Folder className="h-3.5 w-3.5" />
          </button>
        )}

        {(onOpenTool || onOpenOrganize || onOpenInDocs) && (
          <PdfToolsDropdown
            onOpenTool={onOpenTool}
            onOpenOrganize={onOpenOrganize}
            onOpenInDocs={onOpenInDocs}
            isOpeningInDocs={isOpeningInDocs}
          />
        )}

        <button
          type="button"
          onClick={onExport}
          className="h-8 px-3.5 rounded-xl text-xs font-medium bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] active:scale-[0.98] transition-all inline-flex items-center gap-1.5 cursor-pointer"
          title="Export copy to another folder"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
