import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  FolderOpen,
  MoreHorizontal,
  Star,
  Trash2,
} from 'lucide-react';
import { RecentWhiteboardItem } from './WhiteboardRecentStorage';
import { cn } from '@/lib/utils';

interface WhiteboardRecentActionsProps {
  item: RecentWhiteboardItem;
  compact?: boolean;
  onOpenBoard: (board: RecentWhiteboardItem) => void;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onRevealFolder: (filePath: string, e: React.MouseEvent) => void;
  onDeleteBoard: (board: RecentWhiteboardItem, e: React.MouseEvent) => void;
  onMenuOpenChange?: (open: boolean) => void;
}

/** Hub-matched frosted action menu (`...`) for recent Whiteboard cards and rows. */
export const WhiteboardRecentActions: React.FC<WhiteboardRecentActionsProps> = ({
  item,
  compact = false,
  onOpenBoard,
  onToggleStar,
  onRevealFolder,
  onDeleteBoard,
  onMenuOpenChange,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const setOpen = (next: boolean) => {
    setMenuOpen(next);
    onMenuOpenChange?.(next);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  return (
    <div
      ref={menuRef}
      className={cn(
        'relative shrink-0 transition-opacity duration-150',
        !compact &&
          (menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100')
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen(!menuOpen)}
        aria-expanded={menuOpen}
        aria-label={`Actions for ${item.title}`}
        className={cn(
          'h-7 w-7 rounded-xl flex items-center justify-center transition-all cursor-pointer outline-none',
          'bg-white/95 dark:bg-[#1c1d21]/95 text-on-surface border border-outline-variant/25 dark:border-white/[0.08]',
          'shadow-[0_2px_8px_rgba(15,23,42,0.10)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.34)]',
          'hover:bg-white dark:hover:bg-[#24262c] active:scale-[0.95]',
          menuOpen && 'bg-white dark:bg-[#24262c]'
        )}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-44 p-1.5 rounded-2xl bg-white/95 dark:bg-[#1c1d21]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_18px_40px_-10px_rgba(15,23,42,0.20)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.48)] z-50 animate-in fade-in zoom-in-95 duration-100"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onOpenBoard(item);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left"
          >
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            <span>Open</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              setOpen(false);
              onToggleStar(item.filePath || item.id, e);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left"
          >
            <Star
              className={cn(
                'w-3.5 h-3.5',
                item.starred ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
              )}
            />
            <span>{item.starred ? 'Remove star' : 'Star board'}</span>
          </button>

          {item.filePath && (
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                setOpen(false);
                onRevealFolder(item.filePath!, e);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
              <span>Show in folder</span>
            </button>
          )}

          <div className="my-1 border-t border-slate-900/[0.06] dark:border-white/[0.08]" />

          <button
            type="button"
            role="menuitem"
            onClick={(e) => {
              setOpen(false);
              onDeleteBoard(item, e);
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
};
