import React from 'react';
import { Folder, Star, Trash2 } from 'lucide-react';
import { RecentPdfItem } from './PdfRecentStorage';
import { cn } from '@/lib/utils';

interface PdfRecentActionsProps {
  item: RecentPdfItem;
  compact?: boolean;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onRevealFolder: (filePath: string, e: React.MouseEvent) => void;
  onDeleteItem: (item: RecentPdfItem, e: React.MouseEvent) => void;
}

/** Hover quick-action controls (Star, Reveal Folder, Delete) for recent PDF entries. */
export const PdfRecentActions: React.FC<PdfRecentActionsProps> = ({
  item,
  compact = false,
  onToggleStar,
  onRevealFolder,
  onDeleteItem,
}) => (
  <div
    className={cn(
      'flex items-center gap-0.5 transition-opacity opacity-0 group-hover:opacity-100 focus-within:opacity-100',
      !compact &&
        'bg-white/95 dark:bg-[#242730]/95 backdrop-blur-sm p-1 rounded-xl border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_2px_8px_rgba(15,23,42,0.08)]'
    )}
    onClick={(e) => e.stopPropagation()}
  >
    <button
      type="button"
      onClick={(e) => onToggleStar(item.id, e)}
      className={cn(
        'p-1.5 rounded-lg hover:bg-slate-100/80 dark:hover:bg-white/[0.07] cursor-pointer transition-colors',
        item.starred ? 'text-amber-500' : 'text-outline hover:text-amber-500'
      )}
      title={item.starred ? 'Unstar document' : 'Star document'}
    >
      <Star className={cn('w-3.5 h-3.5', item.starred && 'fill-amber-400 text-amber-500')} />
    </button>
    <button
      type="button"
      onClick={(e) => onRevealFolder(item.filePath, e)}
      className="p-1.5 rounded-lg hover:bg-slate-100/80 dark:hover:bg-white/[0.07] text-outline hover:text-on-surface cursor-pointer transition-colors"
      title="Reveal in folder"
    >
      <Folder className="w-3.5 h-3.5" />
    </button>
    <button
      type="button"
      onClick={(e) => onDeleteItem(item, e)}
      className="p-1.5 rounded-lg hover:bg-rose-50/75 dark:hover:bg-rose-950/40 text-outline hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer transition-colors"
      title="Delete document"
    >
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  </div>
);
