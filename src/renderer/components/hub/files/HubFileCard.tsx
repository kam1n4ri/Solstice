import React from 'react';
import { ArrowUpRight, FolderOpen, Trash2 } from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { cn } from '@/lib/utils';

interface HubFileCardProps {
  file: RecentFileRecord;
  viewMode?: 'grid' | 'list';
  onOpen: (tool: ToolId, filePath: string) => void;
  onReveal: (filePath: string) => void;
  onDelete: (filePath: string) => void;
}

const TOOL_BRAND: Record<string, { text: string; colorCls: string; hoverBorder: string }> = {
  docs: {
    text: 'docs',
    colorCls: 'text-blue-600/90 dark:text-blue-400',
    hoverBorder: 'hover:border-blue-200/80 dark:hover:border-blue-800/50',
  },
  pdf: {
    text: 'pdf',
    colorCls: 'text-rose-500/90 dark:text-rose-400',
    hoverBorder: 'hover:border-rose-200/80 dark:hover:border-rose-800/50',
  },
  whiteboard: {
    text: 'whiteboard',
    colorCls: 'text-amber-600/90 dark:text-amber-400',
    hoverBorder: 'hover:border-amber-200/80 dark:hover:border-amber-800/50',
  },
  sheets: {
    text: 'sheets',
    colorCls: 'text-emerald-600/90 dark:text-emerald-400',
    hoverBorder: 'hover:border-emerald-200/80 dark:hover:border-emerald-800/50',
  },
  slides: {
    text: 'slides',
    colorCls: 'text-orange-500/90 dark:text-orange-400',
    hoverBorder: 'hover:border-orange-200/80 dark:hover:border-orange-800/50',
  },
  photo: {
    text: 'photo',
    colorCls: 'text-fuchsia-700/80 dark:text-fuchsia-300/90',
    hoverBorder: 'hover:border-fuchsia-200/80 dark:hover:border-fuchsia-800/45',
  },
  audio: {
    text: 'audio',
    colorCls: 'text-violet-600/90 dark:text-violet-400',
    hoverBorder: 'hover:border-violet-200/80 dark:hover:border-violet-800/50',
  },
  video: {
    text: 'video',
    colorCls: 'text-indigo-600/90 dark:text-indigo-400',
    hoverBorder: 'hover:border-indigo-200/80 dark:hover:border-indigo-800/50',
  },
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

export const HubFileCard: React.FC<HubFileCardProps> = ({
  file,
  viewMode = 'grid',
  onOpen,
  onReveal,
  onDelete,
}) => {
  const brand = TOOL_BRAND[file.tool] || {
    text: file.tool,
    colorCls: 'text-on-surface-variant',
    hoverBorder: 'hover:border-outline-variant/60',
  };

  const locationLabel = formatLocation(file.filePath);
  const modifiedLabel = formatModified(file.lastModified);

  const actionButtons = (
    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onReveal(file.filePath);
        }}
        title="Reveal in folder"
        aria-label={`Reveal ${file.fileName} in folder`}
        className="p-1.5 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container/80 transition-colors cursor-pointer"
      >
        <FolderOpen className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(file.filePath);
        }}
        title="Delete file"
        aria-label={`Delete ${file.fileName}`}
        className="p-1.5 rounded-lg text-outline hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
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
        className="group flex items-center justify-between gap-4 px-3 py-2.5 rounded-xl hover:bg-surface-container-low/80 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300/70"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span
            className={cn(
              'w-20 shrink-0 font-caveat text-lg font-bold lowercase tracking-wide leading-none whitespace-nowrap',
              brand.colorCls
            )}
          >
            {brand.text}
          </span>
          <p className="text-xs font-medium text-on-surface truncate">
            {file.fileName}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden md:inline text-[11px] text-outline truncate max-w-[180px]" title={file.filePath}>
            {locationLabel}
          </span>
          {actionButtons}
          <span className="text-[11px] text-outline font-mono w-16 text-right">
            {modifiedLabel}
          </span>
        </div>
      </div>
    );
  }

  return (
    <article
      onClick={() => onOpen(file.tool, file.filePath)}
      className={cn(
        'group flex flex-col justify-between p-4 rounded-2xl bg-surface-container-lowest border border-outline-variant/30 transition-all duration-150 cursor-pointer select-none',
        'shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(15,23,42,0.05)]',
        brand.hoverBorder
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span
            className={cn(
              'font-caveat text-[21px] font-bold lowercase tracking-wide leading-none',
              brand.colorCls
            )}
          >
            {brand.text}
          </span>
          {actionButtons}
        </div>

        <h4 className="text-sm font-semibold text-on-surface tracking-tight truncate">
          {file.fileName}
        </h4>

        <p className="text-[11px] text-outline truncate mt-0.5" title={file.filePath}>
          {locationLabel}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-outline-variant/15 flex items-center justify-between text-[11px] text-on-surface-variant">
        <span>{modifiedLabel}</span>
        <span className="inline-flex items-center gap-1 text-outline group-hover:text-on-surface transition-colors font-medium">
          <span>Open</span>
          <ArrowUpRight className="w-3 h-3 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </article>
  );
};
