import React, { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { RecentFileRecord } from '@shared/types';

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
      className="fixed inset-0 z-50 bg-black/25 backdrop-blur-[2px] flex items-center justify-center p-4 animate-in fade-in duration-150 select-none"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        className="bg-white dark:bg-[#191d29] border border-slate-900/[0.08] dark:border-white/[0.1] rounded-2xl shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] max-w-sm w-full p-5 space-y-4 relative animate-in zoom-in-95 duration-150 text-on-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={isDeleting}
          onClick={onClose}
          title="Close dialog"
          className="absolute top-4 right-4 p-1 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-50/80 dark:bg-rose-950/40 text-rose-700/90 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50 flex items-center justify-center shrink-0">
            <Trash2 className="h-4 w-4" />
          </div>
          <div className="flex-1 pr-4">
            <h3 id="hub-delete-dialog-title" className="text-sm font-semibold text-on-surface">
              Delete File
            </h3>
            <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
              Delete <strong className="text-on-surface font-medium">&ldquo;{file.fileName}&rdquo;</strong> from your computer? This cannot be undone.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container/70">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onConfirmDelete(file)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-50/80 dark:bg-rose-950/40 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700/90 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isDeleting ? 'Deleting...' : 'Delete File'}
          </button>
        </div>
      </div>
    </div>
  );
};
