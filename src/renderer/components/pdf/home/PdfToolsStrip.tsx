import React from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { PdfToolIllustration } from './PdfToolIllustration';
import { FEATURED_HOME_TOOL_IDS, PDF_TOOLS } from './pdfToolsCatalog';

interface PdfToolsStripProps {
  searchQuery?: string;
  onOpenTool: (toolId: string) => void;
  onOpenAllTools: () => void;
}

const FEATURED_TOOLS = FEATURED_HOME_TOOL_IDS.map((id) =>
  PDF_TOOLS.find((t) => t.id === id)
).filter((t): t is NonNullable<typeof t> => Boolean(t));

/** Quick-launch showcase for featured PDF tools using the same illustrated card style as the Tools tab. */
export const PdfToolsStrip: React.FC<PdfToolsStripProps> = ({
  searchQuery = '',
  onOpenTool,
  onOpenAllTools,
}) => {
  const q = searchQuery.trim().toLowerCase();
  const visibleTools = q
    ? PDF_TOOLS.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.shortHint.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
      )
    : FEATURED_TOOLS;

  if (visibleTools.length === 0) return null;

  return (
    <section className="mb-8 select-none">
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-on-surface">
            {q ? 'Matching Tools' : 'Quick Tools'}
          </h2>
          <span className="text-[11px] text-slate-400 dark:text-[#7a7a86]">
            {q ? visibleTools.length : PDF_TOOLS.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAllTools}
          className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer group"
        >
          <span>All {PDF_TOOLS.length} tools</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {visibleTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onOpenTool(tool.id)}
              className="group p-4 rounded-2xl text-left cursor-pointer select-none outline-none transition-all duration-200 flex flex-col justify-between bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2b2b31] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.11)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] hover:-translate-y-0.5 active:scale-[0.99]"
            >
              <div className="flex items-center justify-center pb-3">
                <PdfToolIllustration
                  toolId={tool.id}
                  compact
                  FallbackIcon={Icon}
                />
              </div>

              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-[#9898a6] shrink-0 stroke-[1.85]" />
                    <h3 className="text-[13px] font-semibold text-on-surface tracking-[-0.01em] truncate">
                      {tool.name}
                    </h3>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 dark:text-[#666672] opacity-0 group-hover:opacity-100 group-hover:text-slate-600 dark:group-hover:text-[#d4d4dc] transition-all shrink-0" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-[#9696a2] leading-snug line-clamp-2">
                  {tool.shortHint}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
