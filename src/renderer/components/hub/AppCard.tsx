import React, { useState } from 'react';
import {
  ArrowUpRight,
  BarChart2,
  BookOpen,
  FileText,
  Image,
  Layers,
  Loader2,
  PenTool,
  Presentation,
  Table,
  Video,
} from 'lucide-react';
import { ToolDefinition } from '@shared/types';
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
  photo: 'Layers & retouching',
};

const TOOL_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  docs: FileText,
  pdf: BookOpen,
  whiteboard: PenTool,
  photo: Image,
  sheets: Table,
  slides: Presentation,
  audio: BarChart2,
  video: Video,
};

export const AppCard: React.FC<AppCardProps> = ({ tool, isOpen, onLaunch }) => {
  const [isLaunching, setIsLaunching] = useState(false);
  const displayName = tool.name.replace(/^Solstice\s+/i, '');
  const Icon = TOOL_ICON[tool.id] || Layers;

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
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/75 dark:bg-[#191d29]/70 border border-slate-900/[0.05] dark:border-white/[0.07] text-on-surface-variant opacity-80">
        <div className="flex items-center gap-3 min-w-0">
          <Icon className="h-4 w-4 shrink-0" />
          <span className="text-[13px] font-medium truncate">{displayName}</span>
        </div>
        <span className="text-[10px] font-medium text-outline shrink-0">Soon</span>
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
        'group flex flex-col justify-between p-5 rounded-2xl text-left cursor-pointer select-none transition-all duration-200',
        'bg-white dark:bg-[#191d29]',
        'border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-white/[0.08] dark:hover:border-white/[0.16]',
        'shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_22px_-8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)]',
        'hover:shadow-[0_4px_10px_rgba(15,23,42,0.04),0_18px_36px_-12px_rgba(15,23,42,0.11),inset_0_1px_0_rgba(255,255,255,1)]',
        'dark:shadow-[0_6px_20px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.05)]',
        'hover:-translate-y-0.5 active:scale-[0.985] outline-none focus-visible:ring-2 focus-visible:ring-slate-900/15'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="h-10 w-10 rounded-xl flex items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100/90 dark:from-white/[0.08] dark:to-white/[0.03] border border-slate-900/[0.06] dark:border-white/[0.1] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(15,23,42,0.03)] group-hover:border-slate-900/[0.1] dark:group-hover:border-white/[0.16] transition-all duration-200">
          <Icon className="h-[18px] w-[18px] text-on-surface" />
        </span>

        {isLaunching ? (
          <Loader2 className="h-4 w-4 animate-spin text-outline" />
        ) : isOpen ? (
          <span className="block h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.16)]" title="Open" />
        ) : (
          <ArrowUpRight className="h-4 w-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all duration-200" />
        )}
      </div>

      <div className="mt-5 min-w-0">
        <p className="text-[14px] font-semibold tracking-[-0.01em] text-on-surface leading-tight truncate">
          {displayName}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-tight mt-1 truncate">
          {shortDesc}
        </p>
      </div>
    </div>
  );
};
