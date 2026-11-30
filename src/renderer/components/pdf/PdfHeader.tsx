import React from 'react';
import {
  ArrowLeft,
  Printer,
  Download,
  Folder,
  CloudCheck,
} from 'lucide-react';
import { PdfToolsDropdown } from './PdfToolsDropdown';

interface PdfHeaderProps {
  title: string;
  onTitleChange: (newTitle: string) => void;
  onTitleCommit: (newTitle: string) => void;
  statusText?: string;
  filePath: string | null;
  onRevealFolder: () => void;
  onPrint: () => void;
  onExport: () => void;
  onBackToHome: () => void;
  backTitle?: string;
  onOpenOrganize?: () => void;
  onOpenTool?: (toolId: string) => void;
}

export const PdfHeader: React.FC<PdfHeaderProps> = ({
  title,
  onTitleChange,
  onTitleCommit,
  statusText = 'All changes saved',
  filePath,
  onRevealFolder,
  onPrint,
  onExport,
  onBackToHome,
  backTitle = 'Return to PDF Home',
  onOpenOrganize,
  onOpenTool,
}) => {
  return (
    <header className="h-12 border-b border-outline-variant/25 bg-surface-container-low/80 dark:bg-surface/95 backdrop-blur-md px-4 flex items-center justify-between sticky top-0 z-20 select-none">
      {/* 1. Left: Back Arrow, Brand Logo, Title Input, Explorer Folder, Saving Status */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onBackToHome}
          className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer shrink-0"
          title={backTitle}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        {/* Solstice PDF Brand Logo Text */}
        <div className="flex items-baseline select-none shrink-0 pr-1">
          <span className="text-base font-bold tracking-tight text-on-surface">
            Solstice
          </span>
          <span className="font-caveat text-xl font-bold text-rose-500/90 dark:text-rose-400 ml-1.5 lowercase tracking-wide">
            pdf
          </span>
        </div>

        <div className="h-5 w-px bg-outline-variant/30 mx-1 shrink-0" />

        {/* Editable Document Title Input */}
        <input
          type="text"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          onBlur={() => onTitleCommit(title)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              (e.target as HTMLInputElement).blur();
            }
          }}
          placeholder="Untitled document"
          className="bg-transparent hover:bg-surface-container/60 focus:bg-surface-container-lowest px-2 py-0.5 rounded-lg text-[16px] sm:text-[17px] font-medium text-on-surface leading-tight focus:outline-none focus:ring-1 focus:ring-rose-300/70 transition-colors w-40 sm:w-60 truncate"
          title="Click to rename document"
        />

        {/* Show in File Explorer Folder Button */}
        <button
          type="button"
          onClick={onRevealFolder}
          title={filePath ? `Reveal in File Explorer (${filePath})` : 'File not yet saved to disk'}
          className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer shrink-0"
        >
          <Folder className="h-4 w-4" />
        </button>

        {/* Saving Status Indicator */}
        <div className="flex items-center gap-1.5 text-xs ml-1 shrink-0">
          <CloudCheck
            className={`h-3.5 w-3.5 ${
              statusText.toLowerCase().includes('error') || statusText.toLowerCase().includes('failed')
                ? 'text-rose-500/85'
                : 'text-outline'
            }`}
          />
          <span
            className={`text-[11px] font-sans ${
              statusText.toLowerCase().includes('error') || statusText.toLowerCase().includes('failed')
                ? 'text-rose-600/90 dark:text-rose-400 font-medium'
                : 'text-outline'
            }`}
          >
            {statusText}
          </span>
        </div>
      </div>

      {/* 2. Right: Tools Dropdown, Print & Export Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {(onOpenTool || onOpenOrganize) && (
          <PdfToolsDropdown onOpenTool={onOpenTool} onOpenOrganize={onOpenOrganize} />
        )}

        <button
          type="button"
          onClick={onPrint}
          className="p-1.5 rounded-full border border-outline-variant/25 bg-surface-container-lowest/90 hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors flex items-center cursor-pointer"
          title="Print Document"
        >
          <Printer className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onExport}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-rose-50/85 dark:bg-rose-950/40 hover:bg-rose-100/85 dark:hover:bg-rose-900/50 text-rose-700/90 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50 active:scale-[0.98] transition-all cursor-pointer"
          title="Export Document"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
