import React from 'react';
import {
  Layers,
  Scissors,
  Grid,
  Stamp,
  Hash,
  Image as ImageIcon,
  Shield,
  ArrowRight,
} from 'lucide-react';

interface PdfToolsStripProps {
  onOpenTool: (toolId: string) => void;
  onOpenAllTools: () => void;
}

const STRIP_TOOLS = [
  { id: 'merge', name: 'Merge', icon: Layers },
  { id: 'split', name: 'Split', icon: Scissors },
  { id: 'organize', name: 'Organize', icon: Grid },
  { id: 'convert', name: 'Convert', icon: ImageIcon },
  { id: 'watermark', name: 'Watermark', icon: Stamp },
  { id: 'page-numbers', name: 'Numbers', icon: Hash },
  { id: 'security', name: 'Protect', icon: Shield },
];

export const PdfToolsStrip: React.FC<PdfToolsStripProps> = ({
  onOpenTool,
  onOpenAllTools,
}) => {
  return (
    <section className="mb-8 select-none">
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
          Tools
        </h2>
        <button
          type="button"
          onClick={onOpenAllTools}
          className="text-xs font-medium text-outline hover:text-on-surface flex items-center gap-1 transition-colors cursor-pointer group"
        >
          <span>All tools</span>
          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {STRIP_TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onOpenTool(tool.id)}
              className="py-3.5 px-3 rounded-2xl bg-surface-container-lowest dark:bg-surface-container/65 dark:hover:bg-surface-container/95 border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.02)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.04)] hover:border-rose-200/80 dark:hover:border-rose-800/50 hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(15,23,42,0.05)] transition-all flex flex-col items-center justify-center gap-2 cursor-pointer group active:scale-[0.98]"
            >
              <div className="w-8 h-8 rounded-xl bg-rose-50/70 dark:bg-rose-950/35 border border-rose-200/45 dark:border-rose-800/40 text-rose-600/85 dark:text-rose-300 flex items-center justify-center transition-transform group-hover:scale-105">
                <Icon className="w-4 h-4 stroke-[1.9]" />
              </div>

              <span className="text-xs font-medium text-on-surface-variant group-hover:text-on-surface transition-colors text-center">
                {tool.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
