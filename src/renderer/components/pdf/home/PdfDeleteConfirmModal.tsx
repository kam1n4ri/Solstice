import React, { useEffect } from 'react';
import { FolderX, Trash2, X } from 'lucide-react';
import { RecentPdfItem } from './PdfRecentStorage';

interface PdfDeleteConfirmModalProps {
  isOpen: boolean;
  item: RecentPdfItem | null;
  onClose: () => void;
  onRemoveFromRecents: (item: RecentPdfItem) => void;
  onDeleteFromDisk: (item: RecentPdfItem) => void;
}

export const PdfDeleteConfirmModal: React.FC<PdfDeleteConfirmModalProps> = ({
  isOpen,
  item,
  onClose,
  onRemoveFromRecents,
  onDeleteFromDisk,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !item) return null;

  const hasFilePath = Boolean(item.filePath);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-delete-dialog-title"
      className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-150 select-none font-sans"
      onClick={onClose}
    >
      <div
        className="bg-surface-container-lowest text-on-surface rounded-2xl border border-outline-variant/35 shadow-xl max-w-md w-full p-5 space-y-4 relative animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          title="Close dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-50/80 dark:bg-rose-950/40 text-rose-600/90 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/40 flex items-center justify-center shrink-0">
            <Trash2 className="h-4 w-4" />
          </div>
          <div className="flex-1 pr-5">
            <h3 id="pdf-delete-dialog-title" className="text-sm font-semibold text-on-surface">
              Remove &ldquo;{item.title}.pdf&rdquo;
            </h3>
            <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
              Deleting removes only your Solstice working copy. Your original external PDF and exported files stay safe.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/15">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-full text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRemoveFromRecents(item)}
              className="px-3 py-1.5 rounded-full text-xs font-medium text-on-surface bg-surface-container-low hover:bg-surface-container border border-outline-variant/25 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FolderX className="h-3.5 w-3.5 text-outline shrink-0" />
              <span>Remove from Recents</span>
            </button>

            {hasFilePath && (
              <button
                type="button"
                onClick={() => onDeleteFromDisk(item)}
                className="px-3 py-1.5 rounded-full text-xs font-medium bg-rose-50/80 dark:bg-rose-950/40 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700/90 dark:text-rose-300 border border-rose-200/60 dark:border-rose-800/50 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span>Delete File</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
