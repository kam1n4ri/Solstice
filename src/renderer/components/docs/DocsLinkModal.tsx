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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-2xl text-on-surface animate-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/15">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-on-surface">Insert / Edit Link</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-surface-container text-outline hover:text-on-surface transition-colors cursor-pointer"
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
              className="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/25 text-on-surface text-xs placeholder:text-outline focus:outline-none focus:border-blue-300/70 focus:bg-surface-container-lowest transition-colors"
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
              className="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/25 text-on-surface text-xs placeholder:text-outline focus:outline-none focus:border-blue-300/70 focus:bg-surface-container-lowest transition-colors"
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
                className="px-3 py-1.5 rounded-full text-xs font-medium text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!url.trim()}
                className="px-4 py-1.5 rounded-full text-xs font-medium bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-blue-700/90 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 disabled:opacity-40 transition-colors cursor-pointer"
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
