import React, { useState } from 'react';
import {
  ArrowUpRight,
  BarChart2,
  Layers,
  Loader2,
  Presentation,
  Table,
  Video,
} from 'lucide-react';
import { ToolDefinition } from '@shared/types';
import { StudioPreviewArt } from './StudioPreviewArt';
import { cn } from '@/lib/utils';

interface AppCardProps {
  tool: ToolDefinition;
  isOpen: boolean;
  onLaunch: (toolId: ToolDefinition['id']) => Promise<void>;
}

const SHORT_LABEL: Record<string, string> = {
  docs: 'Documents & writing',
  pdf: 'Reader & PDF tools',
  whiteboard: 'Canvas & diagrams',
  photo: 'GPU photo & layer studio',
  toolbox: 'Everyday utilities',
};

const UPCOMING_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  sheets: Table,
  slides: Presentation,
  audio: BarChart2,
  video: Video,
};

export const AppCard: React.FC<AppCardProps> = ({ tool, onLaunch }) => {
  const [isLaunching, setIsLaunching] = useState(false);
  const displayName = tool.name.replace(/^Solstice\s+/i, '');

  const handleLaunch = async () => {
    if (!tool.isAvailable || isLaunching) return;
    try {
      setIsLaunching(true);
      await onLaunch(tool.id);
    } finally {
      setIsLaunching(false);
    }
  };

  if (!tool.isAvailable) {
    const UpcomingIcon = UPCOMING_ICON[tool.id] || Layers;
    return (
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-surface-container-lowest/70 dark:bg-[#252529]/80 border border-slate-900/[0.045] dark:border-transparent text-on-surface-variant">
        <div className="flex items-center gap-2.5 min-w-0">
          <UpcomingIcon className="h-4 w-4 text-slate-400 dark:text-[#7a7a86] shrink-0" />
          <span className="text-[12.5px] font-medium truncate">{displayName}</span>
        </div>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-900/[0.045] dark:bg-[#313138] text-slate-500 dark:text-[#9898a6] shrink-0">
          Soon
        </span>
      </div>
    );
  }

  const shortDesc = SHORT_LABEL[tool.id] || tool.tagline;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleLaunch}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleLaunch();
        }
      }}
      className={cn(
        'group flex flex-col overflow-hidden rounded-2xl text-left cursor-pointer select-none transition-all duration-200',
        'bg-surface-container-lowest dark:bg-[#252529]',
        'border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent dark:hover:bg-[#2a2a2f]',
        'shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.06)]',
        'hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.32)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.45)]',
        'hover:-translate-y-0.5 active:scale-[0.988] outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15 dark:focus-visible:ring-white/20'
      )}
    >
      <StudioPreviewArt toolId={tool.id} />

      <div className="px-4 py-3.5 flex items-center justify-between gap-2 border-t border-slate-900/[0.045] dark:border-white/[0.05]">
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold tracking-[-0.01em] text-on-surface leading-tight truncate">
            {displayName}
          </p>
          <p className="text-[11.5px] text-slate-500 dark:text-[#9696a2] leading-tight mt-0.5 truncate">
            {shortDesc}
          </p>
        </div>

        {isLaunching ? (
          <Loader2 className="h-4 w-4 animate-spin text-outline shrink-0" />
        ) : (
          <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-[#666672] group-hover:text-slate-600 dark:group-hover:text-[#d4d4dc] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200 shrink-0" />
        )}
      </div>
    </div>
  );
};
