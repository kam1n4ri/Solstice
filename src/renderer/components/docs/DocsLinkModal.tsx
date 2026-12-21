import React, { useState, useEffect, useRef } from 'react';
import { X, Link2 } from 'lucide-react';

export interface LinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialUrl?: string;
  initialText?: string;
  onSave: (url: string, text?: string) => void;
  onRemove: () => void;
}

function normalizeSafeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return null;
  return /^https?:\/\//i.test(trimmed) || /^mailto:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
}

export const DocsLinkModal: React.FC<LinkModalProps> = ({
  isOpen,
  onClose,
  initialUrl = '',
  initialText = '',
  onSave,
  onRemove,
}) => {
  const [url, setUrl] = useState(initialUrl);
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUrl(initialUrl);
    setText(initialText);
    setError(null);
    if (isOpen) {
      const timer = window.setTimeout(() => {
        if (initialText) {
          urlInputRef.current?.focus();
          urlInputRef.current?.select();
        } else {
          textInputRef.current?.focus();
        }
      }, 50);
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, initialUrl, initialText, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = normalizeSafeUrl(url);
    if (!safeUrl) {
      setError('Enter a valid web link or email address.');
      return;
    }
    onSave(safeUrl, text.trim());
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 dark:bg-black/55 backdrop-blur-[2px] p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-slate-900/[0.08] dark:border-transparent bg-white dark:bg-[#252529] p-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65)] text-on-surface animate-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/15 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] text-slate-600 dark:text-slate-300 flex items-center justify-center">
              <Link2 className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-on-surface">Insert / Edit Link</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-surface-container/70 text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-on-surface-variant mb-1">Text</label>
            <input
              ref={textInputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Text to display..."
              className="w-full px-3 py-2 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-outline-variant/25 dark:border-transparent text-on-surface text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06] dark:focus:ring-white/[0.10] transition-all"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-on-surface-variant mb-1">Link URL</label>
            <input
              ref={urlInputRef}
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError(null);
              }}
              placeholder="https://example.com"
              className="w-full px-3 py-2 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-outline-variant/25 dark:border-transparent text-on-surface text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06] dark:focus:ring-white/[0.10] transition-all"
            />
            {error && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{error}</p>}
          </div>

          <div className="flex justify-between items-center pt-2">
            {initialUrl ? (
              <button
                type="button"
                onClick={() => {
                  onRemove();
                  onClose();
                }}
                className="text-xs text-rose-600 dark:text-rose-400 hover:underline transition-colors cursor-pointer"
              >
                Remove link
              </button>
            ) : <div />}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-xl text-xs font-medium text-on-surface bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-200/70 dark:hover:bg-[#383842] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!url.trim()}
                className="h-9 px-4 rounded-xl text-xs font-medium bg-[#141416] dark:bg-[#f1f3f7] hover:opacity-90 text-white dark:text-[#141416] disabled:opacity-40 active:scale-[0.98] transition-all cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
