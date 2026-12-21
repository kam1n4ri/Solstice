import React, { useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PdfToolIllustration } from './PdfToolIllustration';
import {
  PDF_TOOLS,
  PDF_TOOL_CATEGORIES,
  type PdfToolCategory,
} from './pdfToolsCatalog';
import { cn } from '@/lib/utils';

interface PdfAllToolsViewProps {
  searchQuery: string;
  onOpenTool: (toolId: string) => void;
}

function getBalancedRowSpan(idx: number, count: number): string {
  const rem = count % 3;
  if (rem === 0) return 'md:col-span-2';
  if (rem === 2 && idx >= count - 2) return 'md:col-span-3';
  if (rem === 1) {
    if (count === 1) return 'md:col-span-6';
    if (idx >= count - 4) return 'md:col-span-3';
  }
  return 'md:col-span-2';
}

function getBentoCardLayout(idx: number, total: number, useHeroBento: boolean) {
  if (useHeroBento) {
    if (idx === 0 || idx === 2) return { span: 'md:col-span-2 md:row-span-2', tall: true };
    if (idx === 1 || idx === 3) return { span: 'md:col-span-2', tall: false };
    return { span: getBalancedRowSpan(idx - 4, total - 4), tall: false };
  }
  return { span: getBalancedRowSpan(idx, total), tall: false };
}

/** Scalable monochrome bento tools directory matching Hub's Light Mode craft. */
export const PdfAllToolsView: React.FC<PdfAllToolsViewProps> = ({
  searchQuery,
  onOpenTool,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<PdfToolCategory>('all');
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const btn = btnRefs.current[selectedCategory];
    if (!btn) return;
    setPillStyle({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
  }, [selectedCategory]);

  const query = searchQuery.trim().toLowerCase();
  const filteredTools = PDF_TOOLS.filter((tool) => {
    if (selectedCategory !== 'all' && tool.category !== selectedCategory) return false;
    if (!query) return true;
    return (
      tool.name.toLowerCase().includes(query) ||
      tool.description.toLowerCase().includes(query)
    );
  });

  const useHeroBento = selectedCategory === 'all' && !query && filteredTools.length >= 6;

  return (
    <div className="flex-1 flex flex-col">
      {/* Borderless Gliding Category Tabs */}
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="relative inline-flex items-center gap-1 overflow-x-auto max-w-full no-scrollbar">
          {pillStyle.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 rounded-lg bg-slate-900/[0.06] dark:bg-[#2c2c33] transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{ left: pillStyle.left, width: pillStyle.width }}
            />
          )}
          {PDF_TOOL_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                ref={(el) => {
                  btnRefs.current[cat.id] = el;
                }}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={cn(
                  'relative z-10 px-3 py-1.5 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer',
                  isSelected
                    ? 'text-on-surface font-medium'
                    : 'text-slate-500 dark:text-[#9696a2] hover:text-on-surface'
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-400 dark:text-[#7a7a86] shrink-0">
          {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}
        </span>
      </div>

      {filteredTools.length === 0 ? (
        <div className="rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.055] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] px-6 py-16 text-center">
          <p className="text-xs font-semibold text-on-surface">
            No tools matching &ldquo;{searchQuery}&rdquo;
          </p>
          <p className="text-xs text-slate-400 dark:text-[#868692] mt-1">
            Try another keyword or switch category above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          {filteredTools.map((tool, idx) => {
            const Icon = tool.icon;
            const { span, tall } = getBentoCardLayout(idx, filteredTools.length, useHeroBento);
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onOpenTool(tool.id)}
                className={cn(
                  'group p-5 rounded-2xl text-left cursor-pointer select-none outline-none transition-all duration-200 flex flex-col justify-between',
                  'bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2b2b31]',
                  'border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent',
                  'shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.05)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)]',
                  'hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.11)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] hover:-translate-y-0.5 active:scale-[0.992]',
                  span
                )}
              >
                <div className="flex-1 flex items-center justify-center pb-4">
                  <PdfToolIllustration
                    toolId={tool.id}
                    tall={tall}
                    FallbackIcon={Icon}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-[#9898a6] shrink-0 stroke-[1.85]" />
                      <h3 className="text-[13.5px] font-semibold text-on-surface tracking-[-0.01em] truncate">
                        {tool.name}
                      </h3>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 dark:text-[#666672] opacity-0 group-hover:opacity-100 group-hover:text-slate-600 dark:group-hover:text-[#d4d4dc] transition-all shrink-0" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#9696a2] leading-relaxed">
                    {tool.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
