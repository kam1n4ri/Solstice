import React, { useRef, useState, useEffect } from 'react';
import {
  ArrowLeft,
  CloudCheck,
  Download,
  ChevronDown,
  Folder,
  Info,
  PanelLeft,
} from 'lucide-react';
import { DocsMenuBar } from './DocsMenuBar';
import { DocsMenuBarProps, MenuItem } from './DocsMenuTypes';
import { DocsMenuDropdown } from './DocsMenuDropdown';
import { cn } from '@/lib/utils';

interface DocsHeaderProps extends Omit<DocsMenuBarProps, 'onRenameFocus'> {
  onTitleChange: (newTitle: string) => void;
  statusText?: string;
  onBackToHome?: () => void;
  filePath?: string | null;
}

export const DocsHeader: React.FC<DocsHeaderProps> = ({
  title,
  onTitleChange,
  statusText = 'All changes saved',
  onBackToHome,
  filePath,
  isPrintLayout,
  onToggleLayout,
  showOutlineSidebar,
  onToggleOutlineSidebar,
  ...menuProps
}) => {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [localTitle, setLocalTitle] = useState(title);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const exportContainerRef = useRef<HTMLDivElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLocalTitle(title);
  }, [title]);

  useEffect(
    () => () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    []
  );

  const commitTitle = (val?: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const trimmed = (val !== undefined ? val : localTitle).trim();
    const finalTitle = trimmed || 'Untitled document';
    if (finalTitle !== title) onTitleChange(finalTitle);
  };

  const handleTitleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalTitle(val);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => commitTitle(val), 450);
  };

  const showToast = (msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
      toastTimerRef.current = null;
    }, 3500);
  };

  const handleRenameFocus = () => {
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportContainerRef.current && !exportContainerRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowExportMenu(false);
      }
    };

    if (showExportMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showExportMenu]);

  const exportItems: MenuItem[] = [
    { id: 'exp-docx', label: 'Microsoft Word (.docx)', onClick: () => menuProps.onExport('docx') },
    { id: 'exp-pdf', label: 'PDF Document (.pdf)', onClick: () => menuProps.onExport('pdf') },
    { id: 'exp-md', label: 'Markdown (.md)', onClick: () => menuProps.onExport('md') },
    { id: 'exp-html', label: 'Web Page (.html)', onClick: () => menuProps.onExport('html') },
    { id: 'exp-txt', label: 'Plain Text (.txt)', onClick: () => menuProps.onExport('txt') },
  ];

  return (
    <header className="bg-[#f6f8fb] dark:bg-[#141416] text-on-surface select-none shrink-0 z-30 pt-2.5 pb-1.5 transition-all duration-200 print:hidden">
      <div className="px-4 flex items-center justify-between gap-4">
        {/* Left: Back Arrow, Brand Wordmark, Title, Status, and Menu Bar */}
        <div className="flex items-center gap-2.5 min-w-0">
          {onBackToHome && (
            <button
              type="button"
              onClick={() => {
                commitTitle();
                onBackToHome();
              }}
              title="Return to Docs Home"
              className="h-8 w-8 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}

          {/* Signature Solstice Docs Wordmark */}
          <div className="flex items-baseline select-none shrink-0 pr-1">
            <span className="text-base font-bold tracking-tight text-on-surface">
              Solstice
            </span>
            <span className="font-caveat text-xl font-bold text-[#4f7cc4] dark:text-[#93b7ee] ml-1.5 lowercase tracking-wide">
              docs
            </span>
          </div>

          <div className="h-5 w-px bg-slate-900/[0.08] dark:bg-white/[0.08] mx-0.5 shrink-0" />

          <div className="flex flex-col justify-center min-w-0">
            {/* Title, Folder & Status Row */}
            <div className="flex items-center gap-1.5">
              <input
                ref={titleInputRef}
                type="text"
                value={localTitle}
                onChange={handleTitleInputChange}
                onBlur={() => commitTitle()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitTitle();
                    titleInputRef.current?.blur();
                  } else if (e.key === 'Escape') {
                    if (debounceTimerRef.current) {
                      clearTimeout(debounceTimerRef.current);
                      debounceTimerRef.current = null;
                    }
                    setLocalTitle(title);
                    titleInputRef.current?.blur();
                  }
                }}
                placeholder="Untitled document"
                className="bg-transparent hover:bg-slate-900/[0.045] dark:hover:bg-white/[0.06] focus:bg-surface-container-lowest dark:focus:bg-[#252529] px-2 py-0.5 rounded-lg text-[15px] font-semibold tracking-[-0.01em] text-on-surface leading-tight focus:outline-none focus:ring-2 focus:ring-slate-900/[0.07] dark:focus:ring-white/[0.10] transition-colors w-60 truncate"
              />

              <button
                type="button"
                onClick={() => {
                  if (!filePath) {
                    showToast('Save the document first to open its folder.');
                    return;
                  }
                  if (window.solsticeAPI?.revealInFolder) {
                    window.solsticeAPI.revealInFolder(filePath);
                  }
                }}
                title={filePath ? `Show in folder (${filePath})` : 'Save document first'}
                className={cn(
                  'p-1.5 rounded-lg transition-colors',
                  filePath
                    ? 'text-slate-500 dark:text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] cursor-pointer'
                    : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
                )}
              >
                <Folder className="h-3.5 w-3.5" />
              </button>

              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 ml-1">
                <CloudCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{statusText}</span>
              </div>
            </div>

            {/* Menu Bar Row */}
            <DocsMenuBar
              {...menuProps}
              title={title}
              onRenameFocus={handleRenameFocus}
              isPrintLayout={isPrintLayout}
              onToggleLayout={onToggleLayout}
              showOutlineSidebar={showOutlineSidebar}
              onToggleOutlineSidebar={onToggleOutlineSidebar}
            />
          </div>
        </div>

        {/* Right Actions: Outline Drawer Toggle + Monochrome Elevated Export */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleOutlineSidebar}
            title={showOutlineSidebar ? 'Hide outline' : 'Show document outline'}
            className={cn(
              'h-9 w-9 rounded-xl flex items-center justify-center transition-all cursor-pointer active:scale-[0.98]',
              showOutlineSidebar
                ? 'bg-slate-900/[0.08] dark:bg-white/[0.12] text-on-surface'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
            )}
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <div className="relative" ref={exportContainerRef}>
            <button
              type="button"
              onClick={() => setShowExportMenu((prev) => !prev)}
              title="Export Document"
              className="h-9 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-[#252529] text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.34)] border border-outline-variant/25 dark:border-transparent hover:bg-white dark:hover:bg-[#2e2e34] active:scale-[0.98] inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              <span>Export</span>
              <ChevronDown className="h-3 w-3 text-slate-400" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 top-full mt-1.5 z-50">
                <DocsMenuDropdown
                  items={exportItems}
                  onClose={() => setShowExportMenu(false)}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Non-blocking Frosted Toast Notification */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3.5 py-2 bg-white/95 dark:bg-[#252529]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-transparent text-xs text-on-surface shadow-[0_12px_30px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.55)] rounded-xl animate-in fade-in duration-150">
          <Info className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-2 text-slate-400 hover:text-on-surface text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </header>
  );
};
