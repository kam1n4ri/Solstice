import React from 'react';
import { AlertCircle, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface HubToastMessage {
  message: string;
  type: 'success' | 'error';
}

interface HubToastProps {
  toast: HubToastMessage | null;
  onDismiss: () => void;
}

/** Floating bottom-right notification pill matching Solstice's soft pale palette. */
export const HubToast: React.FC<HubToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm animate-in fade-in slide-in-from-bottom-2 duration-200"
    >
      <div
        className={cn(
          'flex items-center gap-3 pl-3.5 pr-2.5 py-2.5 rounded-2xl border backdrop-blur-md',
          'bg-surface-container-lowest/95 dark:bg-[#242730]/95 text-on-surface',
          'border-outline-variant/25 dark:border-white/[0.08]',
          'shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.42)]'
        )}
      >
        <span
          className={cn(
            'h-6 w-6 rounded-full flex items-center justify-center shrink-0',
            isError
              ? 'bg-rose-50/90 dark:bg-rose-950/60 text-rose-500 dark:text-rose-300'
              : 'bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
          )}
        >
          {isError ? <AlertCircle className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
        </span>

        <p className="text-xs font-medium leading-snug text-on-surface pr-1">
          {toast.message}
        </p>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded-lg text-slate-400 hover:text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
