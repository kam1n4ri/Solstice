import { useEffect } from 'react';

interface UsePdfReaderShortcutsOptions {
  currentPage: number;
  numPages: number;
  isOrganizeMode: boolean;
  onJumpToPage: (page: number) => void;
  onToggleSearch: () => void;
  onExitOrganize: () => void;
}

/**
 * Registers keyboard shortcuts for the PDF reader and Organize Mode.
 */
export function usePdfKeyboardShortcuts({
  currentPage,
  numPages,
  isOrganizeMode,
  onJumpToPage,
  onToggleSearch,
  onExitOrganize,
}: UsePdfReaderShortcutsOptions): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = window.document.activeElement;
      const activeTag = (activeEl?.tagName || '').toLowerCase();
      const isInput =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        (activeEl as HTMLElement)?.isContentEditable;
      if (isInput) return;

      if (isOrganizeMode) {
        if (e.key === 'Escape') {
          e.preventDefault();
          onExitOrganize();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleSearch();
      } else if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
        e.preventDefault();
        onJumpToPage(Math.min(numPages, currentPage + 1));
      } else if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
        e.preventDefault();
        onJumpToPage(Math.max(1, currentPage - 1));
      } else if (e.key === 'ArrowRight' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (window.getSelection()?.toString()) return;
        e.preventDefault();
        onJumpToPage(Math.min(numPages, currentPage + 1));
      } else if (e.key === 'ArrowLeft' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (window.getSelection()?.toString()) return;
        e.preventDefault();
        onJumpToPage(Math.max(1, currentPage - 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        onJumpToPage(1);
      } else if (e.key === 'End') {
        e.preventDefault();
        onJumpToPage(numPages);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPage, numPages, isOrganizeMode, onJumpToPage, onToggleSearch, onExitOrganize]);
}
