import React from 'react';
import {
  Layers,
  Scissors,
  Grid,
  Stamp,
  Hash,
  Image as ImageIcon,
  Shield,
  Minimize2,
  ScanText,
  ArrowRight,
  ArrowUpRight,
} from 'lucide-react';

interface PdfToolsStripProps {
  searchQuery?: string;
  onOpenTool: (toolId: string) => void;
  onOpenAllTools: () => void;
}

const STRIP_TOOLS = [
  { id: 'merge', name: 'Merge', hint: 'Combine PDFs', icon: Layers },
  { id: 'split', name: 'Split', hint: 'Extract pages', icon: Scissors },
  { id: 'organize', name: 'Organize', hint: 'Reorder & rotate', icon: Grid },
  { id: 'compress', name: 'Compress', hint: 'Shrink file size', icon: Minimize2 },
  { id: 'ocr', name: 'OCR Text', hint: 'Searchable scans', icon: ScanText },
  { id: 'convert', name: 'Convert', hint: 'Images & PDF', icon: ImageIcon },
  { id: 'watermark', name: 'Watermark', hint: 'Stamp text', icon: Stamp },
  { id: 'page-numbers', name: 'Numbers', hint: 'Add page #', icon: Hash },
  { id: 'security', name: 'Protect', hint: 'Lock & unlock', icon: Shield },
];

/** Quick-launch strip for offline PDF tools matching Hub's clean monochrome card language. */
export const PdfToolsStrip: React.FC<PdfToolsStripProps> = ({
  searchQuery = '',
  onOpenTool,
  onOpenAllTools,
}) => {
  const q = searchQuery.trim().toLowerCase();
  const visibleTools = q
    ? STRIP_TOOLS.filter(
        (t) => t.name.toLowerCase().includes(q) || t.hint.toLowerCase().includes(q)
      )
    : STRIP_TOOLS;

  if (visibleTools.length === 0) return null;

  return (
    <section className="mb-8 select-none">
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-on-surface">Quick Tools</h2>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {visibleTools.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAllTools}
          className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer group"
        >
          <span>All tools</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-5 xl:grid-cols-9 gap-2.5">
        {visibleTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onOpenTool(tool.id)}
              className="p-3.5 rounded-2xl text-left bg-surface-container-lowest dark:bg-[#242730] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-white/[0.06] dark:hover:border-white/[0.12] shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:-translate-y-0.5 hover:shadow-[0_10px_26px_-10px_rgba(15,23,42,0.10)] transition-all duration-200 flex flex-col justify-between gap-3.5 cursor-pointer group active:scale-[0.985] outline-none"
            >
              <div className="flex items-center justify-between w-full">
                <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-on-surface transition-colors stroke-[1.8]" />
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-500 dark:group-hover:text-slate-300 transition-colors" />
              </div>

              <div className="min-w-0 w-full">
                <p className="text-xs font-semibold text-on-surface truncate">
                  {tool.name}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                  {tool.hint}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
