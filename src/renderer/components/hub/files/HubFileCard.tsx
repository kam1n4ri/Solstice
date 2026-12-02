import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  FolderOpen,
  Image,
  Layers,
  MoreHorizontal,
  PenTool,
  Trash2,
} from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { cn } from '@/lib/utils';

interface HubFileCardProps {
  file: RecentFileRecord;
  viewMode?: 'grid' | 'list';
  onOpen: (tool: ToolId, filePath: string) => void;
  onReveal: (filePath: string) => void;
  onDelete: (filePath: string) => void;
}

const TOOL_META: Record<
  string,
  { label: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  docs: { label: 'Docs', Icon: FileText },
  pdf: { label: 'PDF', Icon: BookOpen },
  whiteboard: { label: 'Whiteboard', Icon: PenTool },
  photo: { label: 'Photo', Icon: Image },
};

function formatLocation(filePath: string): string {
  const parts = filePath.split(/[/\\]+/).filter(Boolean);
  if (parts.length <= 1) return 'Local workspace';
  const folders = parts.slice(0, -1);
  const solsticeIndex = folders.lastIndexOf('Solstice');
  if (solsticeIndex !== -1) {
    return folders.slice(solsticeIndex).join(' / ');
  }
  return folders.slice(-2).join(' / ');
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

function formatFileSize(bytes?: number): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const HubFileCard: React.FC<HubFileCardProps> = ({
  file,
  viewMode = 'grid',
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

  const meta = TOOL_META[file.tool] || {
    label: file.tool.toUpperCase(),
    Icon: Layers,
  };
  const Icon = meta.Icon;
  const locationLabel = formatLocation(file.filePath);
  const modifiedLabel = formatModified(file.lastModified);
  const sizeLabel = formatFileSize(file.fileSize);
  const metaFooter = sizeLabel ? `${modifiedLabel} · ${sizeLabel}` : modifiedLabel;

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
        aria-label={`Actions for ${file.fileName}`}
        className={cn(
          'p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-on-surface hover:bg-slate-100/90 dark:hover:bg-white/[0.08] active:scale-[0.95] transition-all cursor-pointer outline-none',
          menuOpen && 'bg-slate-100 dark:bg-white/[0.09] text-on-surface'
        )}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-1.5 w-44 p-1 rounded-xl bg-white dark:bg-[#1b202d] border border-slate-900/[0.08] dark:border-white/[0.12] shadow-[0_14px_34px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_16px_38px_rgba(0,0,0,0.55)] z-30 animate-in fade-in zoom-in-95 duration-100">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpen(file.tool, file.filePath);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
            <span>Open</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onReveal(file.filePath);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left"
          >
            <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
            <span>Show in folder</span>
          </button>
          <div className="my-1 border-t border-slate-900/[0.06] dark:border-white/[0.08]" />
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onDelete(file.filePath);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-rose-600/90 dark:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-950/40 transition-colors cursor-pointer text-left"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      )}
    </div>
  );

  if (viewMode === 'list') {
    return (
      <div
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
          'group relative flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50/85 dark:hover:bg-white/[0.04] transition-colors cursor-pointer select-none outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-slate-900/15',
          menuOpen && 'z-20'
        )}
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <span className="h-8 w-8 rounded-lg flex items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100/90 dark:from-white/[0.08] dark:to-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.1] shrink-0">
            <Icon className="h-4 w-4 text-on-surface" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-on-surface truncate">
              {file.fileName}
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate sm:hidden">
              {locationLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline text-[11px] text-slate-400 dark:text-slate-500 truncate max-w-[180px]" title={file.filePath}>
            {locationLabel}
          </span>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100/85 dark:bg-white/[0.07] border border-slate-900/[0.05] dark:border-white/[0.09]">
            {meta.label}
          </span>
          {sizeLabel && (
            <span className="hidden sm:inline text-[11px] text-slate-400 dark:text-slate-500 w-14 text-right">
              {sizeLabel}
            </span>
          )}
          <span className="text-[11px] text-slate-400 dark:text-slate-500 w-16 text-right">
            {modifiedLabel}
          </span>
          {actionMenu}
        </div>
      </div>
    );
  }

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
        'group relative flex flex-col justify-between p-5 rounded-2xl transition-all duration-200 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15',
        'bg-white dark:bg-[#191d29]',
        'border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-white/[0.08] dark:hover:border-white/[0.16]',
        'shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_22px_-8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)]',
        'hover:shadow-[0_4px_10px_rgba(15,23,42,0.04),0_18px_36px_-12px_rgba(15,23,42,0.11),inset_0_1px_0_rgba(255,255,255,1)]',
        'dark:shadow-[0_6px_20px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.05)]',
        'hover:-translate-y-0.5 active:scale-[0.985]',
        menuOpen && 'z-20'
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <span className="h-10 w-10 rounded-xl flex items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100/90 dark:from-white/[0.08] dark:to-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(15,23,42,0.03)]">
            <Icon className="h-[18px] w-[18px] text-on-surface" />
          </span>

          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100/85 dark:bg-white/[0.07] border border-slate-900/[0.05] dark:border-white/[0.09]">
              {meta.label}
            </span>
            {actionMenu}
          </div>
        </div>

        <h4 className="text-[14px] font-semibold text-on-surface tracking-[-0.01em] truncate">
          {file.fileName}
        </h4>

        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1" title={file.filePath}>
          {locationLabel}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-900/[0.05] dark:border-white/[0.07] flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
        <span>{metaFooter}</span>
        <span className="inline-flex items-center gap-1 text-slate-400 dark:text-slate-500 group-hover:text-on-surface transition-colors font-medium">
          <span>Open</span>
          <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </article>
  );
};
