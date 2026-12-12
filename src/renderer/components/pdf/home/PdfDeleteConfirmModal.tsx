import React, { useEffect } from 'react';
import { FolderX, Trash2, X } from 'lucide-react';
import { HoldButton } from '@/components/ui/hold-button';
import { RecentPdfItem } from './PdfRecentStorage';

interface PdfDeleteConfirmModalProps {
  isOpen: boolean;
  item: RecentPdfItem | null;
  onClose: () => void;
  onRemoveFromRecents: (item: RecentPdfItem) => void;
  onDeleteFromDisk: (item: RecentPdfItem) => void;
}

/** Hub-matched delete confirmation dialog with Hold-to-Delete safety for PDF working copies. */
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
        className="bg-white dark:bg-[#242730] border border-slate-900/[0.08] dark:border-white/[0.08] rounded-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] max-w-md w-full p-5 space-y-4 relative animate-in zoom-in-95 duration-150 text-on-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-xl text-outline hover:text-on-surface hover:bg-surface-container/70 transition-colors cursor-pointer"
          title="Close dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#f6f8fb] dark:bg-[#2b2f3a] text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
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

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/15 dark:border-white/[0.07]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-xl text-xs font-medium bg-surface-container-lowest dark:bg-surface-container text-on-surface shadow-[0_1px_3px_rgba(15,23,42,0.06)] border border-outline-variant/25 dark:border-white/[0.09] hover:bg-white dark:hover:bg-[#2b2f3a] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRemoveFromRecents(item)}
              className="h-9 px-3 rounded-xl text-xs font-medium text-on-surface bg-[#f6f8fb] dark:bg-[#1c1e24] hover:bg-slate-200/70 dark:hover:bg-[#2b2f3a] transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FolderX className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Remove from Recents</span>
            </button>

            {hasFilePath && (
              <HoldButton
                label="Hold to Delete"
                completedLabel="Deleting..."
                holdDuration={800}
                variant="rose"
                size="md"
                onComplete={() => onDeleteFromDisk(item)}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
