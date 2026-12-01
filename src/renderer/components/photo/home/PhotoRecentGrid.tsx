import React from 'react';
import { FolderOpen, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { RecentPhotoItem, formatPhotoDate } from './PhotoRecentStorage';

interface PhotoRecentGridProps {
  items: RecentPhotoItem[];
  hasQuery?: boolean;
  onOpenItem: (item: RecentPhotoItem) => void;
  onDeleteItem: (item: RecentPhotoItem) => void;
  onOpenFile: () => void;
  onCreateBlank: () => void;
}

export const PhotoRecentGrid: React.FC<PhotoRecentGridProps> = ({
  items,
  hasQuery = false,
  onOpenItem,
  onDeleteItem,
  onOpenFile,
  onCreateBlank,
}) => {
  if (items.length === 0) {
    return (
      <div className="py-24 px-6 flex flex-col items-center justify-center text-center select-none">
        <div className="w-12 h-12 rounded-2xl bg-fuchsia-50/75 dark:bg-fuchsia-950/35 border border-fuchsia-200/60 dark:border-fuchsia-800/40 text-fuchsia-700/80 dark:text-fuchsia-300/90 flex items-center justify-center mb-4">
          <ImageIcon className="w-5 h-5" />
        </div>
        <h2 className="text-sm font-semibold text-on-surface">
          {hasQuery ? 'No matching photos' : 'No recent projects yet'}
        </h2>
        <p className="text-xs text-on-surface-variant mt-1 max-w-sm">
          {hasQuery
            ? 'Try searching by another title.'
            : 'Open any photo, drop an image anywhere here, or start from a blank canvas.'}
        </p>

        {!hasQuery && (
          <div className="flex items-center gap-2.5 mt-5">
            <button
              type="button"
              onClick={onOpenFile}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-full text-xs font-medium bg-surface-container-low dark:bg-surface-container hover:bg-surface-container text-on-surface border border-outline-variant/25 dark:border-white/[0.08] cursor-pointer transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5 text-outline" />
              <span>Open Photo</span>
            </button>
            <button
              type="button"
              onClick={onCreateBlank}
              className="h-9 inline-flex items-center gap-1.5 px-4 rounded-full text-xs font-medium bg-fuchsia-50/85 dark:bg-fuchsia-950/40 hover:bg-fuchsia-100/80 dark:hover:bg-fuchsia-900/50 text-fuchsia-800 dark:text-fuchsia-200 border border-fuchsia-200/70 dark:border-fuchsia-800/50 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Blank Canvas</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      {items.map((item) => (
        <div
          key={item.id}
          role="button"
          tabIndex={0}
          onClick={() => onOpenItem(item)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenItem(item);
            }
          }}
          className="group relative rounded-2xl overflow-hidden bg-surface-container-lowest dark:bg-surface-container/70 dark:hover:bg-surface-container/95 border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)] hover:border-fuchsia-200/80 dark:hover:border-fuchsia-800/50 hover:-translate-y-0.5 transition-all duration-150 cursor-pointer flex flex-col focus:outline-none"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteItem(item);
            }}
            title="Remove project"
            className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-full bg-black/55 hover:bg-rose-600/85 text-white opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          <div className="aspect-[16/10] w-full bg-surface-container-low/65 dark:bg-[#0e0f14] flex items-center justify-center overflow-hidden">
            {item.thumbnailDataUrl ? (
              <img
                src={item.thumbnailDataUrl}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            ) : (
              <ImageIcon className="w-6 h-6 text-outline/50" />
            )}
          </div>

          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-t border-outline-variant/10 dark:border-white/[0.05]">
            <div className="min-w-0">
              <h3 className="text-xs font-medium text-on-surface group-hover:text-fuchsia-700/90 dark:group-hover:text-fuchsia-300 truncate transition-colors">
                {item.title}
              </h3>
              <span className="block text-[10px] text-outline mt-0.5">
                {formatPhotoDate(item.lastModified)}
              </span>
            </div>
            {item.dimensionsLabel && (
              <span className="text-[10px] font-mono text-outline shrink-0">
                {item.dimensionsLabel}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
