import React from 'react';
import { ArrowUpRight, Trash2 } from 'lucide-react';
import { DeskSheet } from './WhiteboardDeskData';
import { DeskIllustrationPreview } from './WhiteboardDeskIllustrations';

interface WhiteboardDeskCardProps {
  sheet: DeskSheet;
  onOpen: (sheet: DeskSheet) => void;
  onDelete: (sheet: DeskSheet) => void;
}

const TAPE_CLASSES: Record<DeskSheet['tapeStyle'], string> = {
  'amber-left': '-top-2.5 left-6 w-12 h-4 bg-amber-100/80 dark:bg-amber-900/45 -rotate-3 border-amber-200/50 dark:border-amber-700/35',
  'mint-top': '-top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 bg-emerald-100/80 dark:bg-emerald-900/45 rotate-2 border-emerald-200/50 dark:border-emerald-700/35',
  'pink-right': '-top-2.5 right-6 w-12 h-4 bg-rose-100/80 dark:bg-rose-900/45 rotate-3 border-rose-200/50 dark:border-rose-700/35',
  'blue-top': '-top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 bg-sky-100/80 dark:bg-sky-900/45 -rotate-2 border-sky-200/50 dark:border-sky-700/35',
};

export const WhiteboardDeskCard: React.FC<WhiteboardDeskCardProps> = ({
  sheet,
  onOpen,
  onDelete,
}) => {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(sheet)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(sheet);
        }
      }}
      className={`group relative bg-surface-container-lowest dark:bg-surface-container/75 dark:hover:bg-surface-container/95 rounded-2xl p-3 border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_2px_10px_rgba(15,23,42,0.03)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.04)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.06)] hover:border-amber-200/80 dark:hover:border-amber-700/50 transition-all duration-200 cursor-pointer flex flex-col focus:outline-none focus:ring-2 focus:ring-amber-300/60 ${sheet.tiltClass} hover:rotate-0 hover:-translate-y-0.5`}
    >
      {/* Translucent Washi Tape */}
      <div
        className={`absolute border backdrop-blur-[1px] pointer-events-none z-10 rounded-[2px] transition-transform duration-200 group-hover:scale-105 ${TAPE_CLASSES[sheet.tapeStyle]}`}
      />

      {/* Delete Button on Hover */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(sheet);
        }}
        className="absolute top-4 right-4 z-20 p-1.5 rounded-lg bg-surface-container-lowest/90 hover:bg-rose-50/90 dark:hover:bg-rose-950/60 text-outline hover:text-rose-600 dark:hover:text-rose-300 border border-outline-variant/25 hover:border-rose-200/70 dark:hover:border-rose-800/50 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all shadow-sm cursor-pointer"
        title="Remove board"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      {/* Miniature Sketch Canvas */}
      <div className="aspect-[16/10] w-full rounded-xl bg-surface-container-low/65 border border-outline-variant/20 overflow-hidden mb-3 relative bg-[radial-gradient(rgba(148,163,184,0.22)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(148,163,184,0.12)_1px,transparent_1px)] [background-size:12px_12px] flex items-center justify-center p-2">
        <DeskIllustrationPreview kind={sheet.illustration} />
      </div>

      {/* Footer Info */}
      <div className="px-1 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-on-surface truncate group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
          {sheet.title}
        </h3>
        <ArrowUpRight className="h-3.5 w-3.5 text-outline opacity-0 group-hover:opacity-100 transition-all shrink-0 -translate-x-1 group-hover:translate-x-0 group-hover:text-amber-600 dark:group-hover:text-amber-400" />
      </div>

      <div className="px-1 flex items-baseline justify-between mt-1">
        <span className="font-caveat text-sm text-on-surface-variant leading-none">
          {sheet.relativeTime}
        </span>
        <span className="text-[10px] font-medium text-outline uppercase tracking-wider">
          Canvas
        </span>
      </div>
    </div>
  );
};
