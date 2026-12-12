import { useEffect } from 'react';

interface UsePdfReaderShortcutsOptions {
  currentPage: number;
  numPages: number;
  isOrganizeMode: boolean;
  isSearchOpen?: boolean;
  disabled?: boolean;
  onJumpToPage: (page: number) => void;
  onToggleSearch: () => void;
  onCloseSearch?: () => void;
  onExitOrganize: () => void;
  onSaveNow?: () => void;
}

/**
 * Registers keyboard shortcuts for the PDF reader and Organize Mode without stealing focus from buttons or inputs.
 */
export function usePdfKeyboardShortcuts({
  currentPage,
  numPages,
  isOrganizeMode,
  isSearchOpen = false,
  disabled = false,
  onJumpToPage,
  onToggleSearch,
  onCloseSearch,
  onExitOrganize,
  onSaveNow,
}: UsePdfReaderShortcutsOptions): void {
  useEffect(() => {
    if (disabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const activeEl = window.document.activeElement as HTMLElement | null;
      const activeTag = (activeEl?.tagName || '').toLowerCase();
      const isTextField =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        activeTag === 'select' ||
        Boolean(activeEl?.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSaveNow?.();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        onToggleSearch();
        return;
      }

      if (isTextField) return;

      if (e.key === 'Escape') {
        if (isOrganizeMode) {
          e.preventDefault();
          onExitOrganize();
          return;
        }
        if (isSearchOpen) {
          e.preventDefault();
          e.stopPropagation();
          onCloseSearch?.();
          return;
        }
        return;
      }

      if (isOrganizeMode) return;

      // Never intercept Space / Arrow keys when a button, link, or interactive widget holds focus
      const isInteractiveControl =
        activeTag === 'button' ||
        activeTag === 'a' ||
        activeEl?.getAttribute('role') === 'button' ||
        Boolean(activeEl?.closest('[data-popover="pdf-tool-options"]'));

      if (isInteractiveControl) return;

      if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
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
  }, [
    currentPage,
    numPages,
    isOrganizeMode,
    isSearchOpen,
    disabled,
    onJumpToPage,
    onToggleSearch,
    onCloseSearch,
    onExitOrganize,
    onSaveNow,
  ]);
}
