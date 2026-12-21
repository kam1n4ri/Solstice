import React, { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { RecentFileRecord } from '@shared/types';
import { HoldButton } from '@/components/ui/hold-button';

interface HubDeleteConfirmModalProps {
  file: RecentFileRecord | null;
  isDeleting?: boolean;
  onClose: () => void;
  onConfirmDelete: (file: RecentFileRecord) => void;
}

export const HubDeleteConfirmModal: React.FC<HubDeleteConfirmModalProps> = ({
  file,
  isDeleting = false,
  onClose,
  onConfirmDelete,
}) => {
  useEffect(() => {
    if (!file) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [file, isDeleting, onClose]);

  if (!file) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hub-delete-dialog-title"
      className="fixed inset-0 z-50 bg-black/25 dark:bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-150 select-none"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        className="bg-white dark:bg-[#252529] border border-slate-900/[0.08] dark:border-transparent rounded-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.6)] max-w-sm w-full p-5 space-y-4 relative animate-in zoom-in-95 duration-150 text-on-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isDeleting}
          onClick={onClose}
          title="Close dialog"
          className="absolute top-4 right-4 p-1.5 rounded-xl text-outline hover:text-on-surface hover:bg-surface-container/70 transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-50/80 dark:bg-rose-500/15 text-rose-700/90 dark:text-rose-300 border border-rose-200/70 dark:border-transparent flex items-center justify-center shrink-0">
            <Trash2 className="h-4 w-4" />
          </div>
          <div className="flex-1 pr-5">
            <h3 id="hub-delete-dialog-title" className="text-sm font-semibold text-on-surface">
              Delete File
            </h3>
            <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
              Delete <strong className="text-on-surface font-medium">&ldquo;{file.fileName}&rdquo;</strong> from your computer? This cannot be undone.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant/15 dark:border-white/[0.07]">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="h-9 px-3.5 rounded-xl text-xs font-medium bg-surface-container-lowest dark:bg-[#313138] text-on-surface shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-none border border-outline-variant/25 dark:border-transparent hover:bg-white dark:hover:bg-[#3a3a43] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-40"
          >
            Cancel
          </button>

          <HoldButton
            label="Hold to Delete"
            completedLabel="Deleting..."
            loadingLabel="Deleting..."
            isLoading={isDeleting}
            holdDuration={800}
            variant="rose"
            size="md"
            onComplete={() => onConfirmDelete(file)}
          />
        </div>
      </div>
    </div>
  );
};
