import React, { useState } from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { ToolDefinition } from '@shared/types';
import { cn } from '@/lib/utils';

interface AppCardProps {
  tool: ToolDefinition;
  isOpen: boolean;
  onLaunch: (toolId: ToolDefinition['id']) => Promise<void>;
}

const SHORT_LABEL: Record<string, string> = {
  docs: 'Write, format, and export documents',
  pdf: 'Read, annotate, merge, and convert PDFs',
  whiteboard: 'Sketch diagrams and freeform notes',
  photo: 'Adjust, layer, crop, and polish images',
};

const CARD_HOVER_BORDER: Record<string, string> = {
  docs: 'hover:border-blue-200/80 dark:hover:border-blue-800/50',
  pdf: 'hover:border-rose-200/80 dark:hover:border-rose-800/50',
  whiteboard: 'hover:border-amber-200/80 dark:hover:border-amber-800/50',
  photo: 'hover:border-fuchsia-200/80 dark:hover:border-fuchsia-800/45',
};

export const AppCard: React.FC<AppCardProps> = ({ tool, isOpen, onLaunch }) => {
  const [isLaunching, setIsLaunching] = useState(false);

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
    return (
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-surface-container-low/60 dark:bg-surface-container/45 border border-outline-variant/15 dark:border-white/[0.07]">
        <div className="flex items-baseline gap-1 min-w-0">
          <span className="text-xs font-semibold text-on-surface/80">Solstice</span>
          <span className={cn('font-caveat text-base font-bold lowercase', tool.brandColorClass || 'text-on-surface-variant')}>
            {tool.brandSuffix || tool.id}
          </span>
        </div>
        <span className="text-[10px] font-medium text-outline shrink-0">Soon</span>
      </div>
    );
  }

  const cardHover = CARD_HOVER_BORDER[tool.id] || CARD_HOVER_BORDER.docs;
  const shortDesc = SHORT_LABEL[tool.id] || tool.tagline;

  return (
    <article
      onClick={handleLaunch}
      className={cn(
        'group flex flex-col justify-between p-5 rounded-2xl bg-surface-container-lowest dark:bg-surface-container/70 dark:hover:bg-surface-container/95 border border-outline-variant/30 dark:border-white/[0.08] transition-all duration-150 cursor-pointer',
        'shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.05)] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(15,23,42,0.06)] dark:hover:shadow-[0_14px_32px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.07)]',
        cardHover
      )}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline select-none">
            <span className="text-[18px] font-bold tracking-tight text-on-surface">Solstice</span>
            <span
              className={cn(
                'font-caveat text-2xl font-bold ml-1.5 lowercase tracking-wide leading-none',
                tool.brandColorClass || 'text-on-surface-variant'
              )}
            >
              {tool.brandSuffix || tool.id}
            </span>
          </div>

          {isOpen && (
            <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/50 dark:border-emerald-800/40 px-2 py-0.5 rounded-full shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Running
            </span>
          )}
        </div>

        <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">{shortDesc}</p>
      </div>

      <div className="mt-5">
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleLaunch();
          }}
          disabled={isLaunching}
          type="button"
          className={cn(
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300/70',
            isOpen
              ? 'bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200/60 dark:border-emerald-800/50'
              : 'bg-surface-container-low dark:bg-surface-container-high/75 text-on-surface border-outline-variant/30 dark:border-white/[0.08] group-hover:bg-surface-container dark:group-hover:bg-surface-container-high'
          )}
        >
          {isLaunching ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : isOpen ? (
            <span>Focus</span>
          ) : (
            <>
              <span>Open</span>
              <ArrowUpRight className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </>
          )}
        </button>
      </div>
    </article>
  );
};
