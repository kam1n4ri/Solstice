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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4 animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-2xl text-on-surface animate-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/15">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-on-surface">Insert Image</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-surface-container text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Headers */}
        <div className="flex border-b border-outline-variant/20 mt-3">
          <button
            type="button"
            onClick={() => setTab('url')}
            className={cn(
              'flex-1 py-2 text-xs font-medium flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer',
              tab === 'url'
                ? 'border-blue-400 text-blue-700/90 dark:text-blue-300'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            )}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Web URL</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            className={cn(
              'flex-1 py-2 text-xs font-medium flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer',
              tab === 'upload'
                ? 'border-blue-400 text-blue-700/90 dark:text-blue-300'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            )}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload File</span>
          </button>
        </div>

        {/* Tab Content */}
        {tab === 'url' ? (
          <form onSubmit={handleUrlSubmit} className="py-4 space-y-3">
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
                className="w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/25 text-on-surface text-xs placeholder:text-outline focus:outline-none focus:border-blue-300/70 focus:bg-surface-container-lowest transition-colors"
              />
              {error && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-full text-xs font-medium text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!imageUrl.trim()}
                className="px-4 py-1.5 rounded-full text-xs font-medium bg-blue-50/80 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-blue-700/90 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/50 disabled:opacity-40 transition-colors cursor-pointer"
              >
                Insert
              </button>
            </div>
          </form>
        ) : (
          <div className="py-6 flex flex-col items-center justify-center">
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
              className="px-4 py-5 rounded-xl border border-dashed border-outline-variant/40 hover:border-blue-300 bg-surface-container-low/60 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 flex flex-col items-center gap-2 text-on-surface-variant hover:text-on-surface transition-colors w-full cursor-pointer"
            >
              <Upload className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-medium">Choose an image from your computer</span>
              <span className="text-[10px] text-outline">PNG, JPG, SVG, WebP, GIF</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
