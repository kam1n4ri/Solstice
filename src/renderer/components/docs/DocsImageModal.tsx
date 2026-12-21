import React, { useState, useRef, useEffect } from 'react';
import { X, Image as ImageIcon, Upload, Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (src: string) => void;
}

function normalizeImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|vbscript):/i.test(trimmed)) return null;
  if (/^data:image\//i.test(trimmed)) return trimmed;
  if (/^data:/i.test(trimmed)) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export const DocsImageModal: React.FC<ImageModalProps> = ({
  isOpen,
  onClose,
  onInsert,
}) => {
  const [tab, setTab] = useState<'url' | 'upload'>('url');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const urlInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    const timer = window.setTimeout(() => {
      if (tab === 'url') urlInputRef.current?.focus();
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
  }, [isOpen, tab, onClose]);

  if (!isOpen) return null;

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeSrc = normalizeImageUrl(imageUrl);
    if (!safeSrc) {
      setError('Enter a valid image web URL.');
      return;
    }
    onInsert(safeSrc);
    setImageUrl('');
    onClose();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      if (base64) {
        onInsert(base64);
        onClose();
      }
    };
    reader.readAsDataURL(file);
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
              <ImageIcon className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-on-surface">Insert Image</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-surface-container/70 text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Segmented Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] mt-3.5">
          <button
            type="button"
            onClick={() => setTab('url')}
            className={cn(
              'py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer',
              tab === 'url'
                ? 'bg-white dark:bg-[#32323a] text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:shadow-none'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Web URL</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={cn(
              'py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer',
              tab === 'upload'
                ? 'bg-white dark:bg-[#32323a] text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:shadow-none'
                : 'text-on-surface-variant hover:text-on-surface'
            )}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload File</span>
          </button>
        </div>

        {/* Tab Content */}
        {tab === 'url' ? (
          <form onSubmit={handleUrlSubmit} className="pt-4 space-y-3">
            <div>
              <input
                ref={urlInputRef}
                type="text"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="https://example.com/image.png"
                className="w-full px-3 py-2 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-outline-variant/25 dark:border-transparent text-on-surface text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/[0.06] dark:focus:ring-white/[0.10] transition-all"
              />
              {error && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-xl text-xs font-medium text-on-surface bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-200/70 dark:hover:bg-[#383842] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!imageUrl.trim()}
                className="h-9 px-4 rounded-xl text-xs font-medium bg-[#141416] dark:bg-[#f1f3f7] hover:opacity-90 text-white dark:text-[#141416] disabled:opacity-40 active:scale-[0.98] transition-all cursor-pointer"
              >
                Insert
              </button>
            </div>
          </form>
        ) : (
          <div className="pt-4 pb-1 flex flex-col items-center justify-center">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-6 rounded-2xl bg-[#f4f7fc] dark:bg-[#1e2430] hover:bg-[#e8f0fc] dark:hover:bg-[#252d3c] flex flex-col items-center gap-2 text-on-surface-variant hover:text-on-surface transition-colors w-full cursor-pointer"
            >
              <Upload className="h-5 w-5 text-slate-600 dark:text-slate-300" />
              <span className="text-xs font-medium text-on-surface">Choose an image from your computer</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500">PNG, JPG, SVG, WebP, GIF</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
