import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  FolderOpen,
  MoreHorizontal,
  Trash2,
} from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { cn } from '@/lib/utils';
import { HubFilePreviewStage } from './HubFilePreviewStage';

interface HubFileCardProps {
  file: RecentFileRecord;
  isHero?: boolean;
  className?: string;
  onOpen: (tool: ToolId, filePath: string) => void;
  onReveal: (filePath: string) => void;
  onDelete: (filePath: string) => void;
}

const TOOL_LABELS: Partial<Record<ToolId, string>> = {
  docs: 'Docs',
  pdf: 'PDF',
  whiteboard: 'Board',
  photo: 'Photo',
};

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatModified(timestamp: number): string {
  if (!timestamp) return 'Recently';
  const diffDays = Math.floor((Date.now() - timestamp) / 86_400_000);
  if (diffDays <= 0) {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diffDays === 1) return 'Yesterday';
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const HubFileCard: React.FC<HubFileCardProps> = ({
  file,
  isHero = false,
  className,
  onOpen,
  onReveal,
  onDelete,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const typeLabel = TOOL_LABELS[file.tool] || file.tool.toUpperCase();
  const displayName =
    file.tool === 'photo' ? file.fileName.replace(/\.solphoto$/i, '') : file.fileName;
  const modifiedLabel = formatModified(file.lastModified);
  const sizeLabel = formatFileSize(file.fileSize);
  const metaLine = sizeLabel ? `${modifiedLabel} · ${sizeLabel}` : modifiedLabel;

  const actionMenu = (
    <div
      ref={menuRef}
      className="relative shrink-0"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-label={`Actions for ${displayName}`}
        className={cn(
          'h-7 w-7 rounded-xl flex items-center justify-center transition-all cursor-pointer outline-none',
          'bg-white/95 dark:bg-[#242730]/95 text-on-surface border border-outline-variant/25 dark:border-white/[0.08]',
          'shadow-[0_2px_8px_rgba(15,23,42,0.10)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.34)]',
          'hover:bg-white dark:hover:bg-[#2b2f3a] active:scale-[0.95]',
          menuOpen && 'bg-white dark:bg-[#2b2f3a]'
        )}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-44 p-1.5 rounded-2xl bg-white/95 dark:bg-[#242730]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_18px_40px_-10px_rgba(15,23,42,0.20)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.48)] z-50 animate-in fade-in zoom-in-95 duration-100"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onOpen(file.tool, file.filePath);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            <span>Open</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onReveal(file.filePath);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left"
          >
            <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
            <span>Show in folder</span>
          </button>

          <div className="my-1 border-t border-slate-900/[0.06] dark:border-white/[0.08]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              onDelete(file.filePath);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-rose-600/90 dark:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-950/40 transition-colors cursor-pointer text-left"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(file.tool, file.filePath)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(file.tool, file.filePath);
        }
      }}
      className={cn(
        'group relative flex flex-col rounded-2xl transition-all duration-200 cursor-pointer select-none outline-none',
        'bg-surface-container-lowest dark:bg-[#242730]',
        'border border-outline-variant/20 dark:border-white/[0.06]',
        'shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)]',
        'hover:shadow-[0_14px_30px_-10px_rgba(15,23,42,0.12)] dark:hover:shadow-[0_14px_32px_rgba(0,0,0,0.40)]',
        menuOpen ? 'z-40' : 'hover:-translate-y-0.5 active:scale-[0.988]',
        className
      )}
    >
      {/* Clipped Preview Canvas */}
      <div className="relative flex-1 min-h-0 overflow-hidden rounded-t-2xl">
        <HubFilePreviewStage file={file} isHero={isHero} />
      </div>

      {/* Corner Badge + Unclipped Action Menu anchored outside overflow-hidden */}
      <div
        className={cn(
          'absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-medium backdrop-blur-md transition-opacity duration-150 pointer-events-none',
          'bg-white/90 dark:bg-[#1c1e24]/85 text-slate-600 dark:text-[#c7ccd6] shadow-[0_1px_4px_rgba(15,23,42,0.08)]',
          menuOpen ? 'opacity-0' : 'group-hover:opacity-0'
        )}
      >
        {sizeLabel || typeLabel}
      </div>

      <div
        className={cn(
          'absolute top-2.5 right-2.5 transition-opacity duration-150 z-30',
          menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
        )}
      >
        {actionMenu}
      </div>

      {/* Clean Minimal Metadata Strip */}
      <div className="px-4 py-3 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h4 className="text-[13px] font-semibold text-on-surface tracking-[-0.01em] truncate">
            {displayName}
          </h4>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
            {metaLine}
          </p>
        </div>

        <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
          {typeLabel}
        </span>
      </div>
    </article>
  );
};
