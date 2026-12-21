import React, { useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import {
  WHITEBOARD_TEMPLATES,
  WHITEBOARD_TEMPLATE_CATEGORIES,
  WhiteboardTemplateItem,
  WhiteboardTemplateCategory,
} from './WhiteboardTemplatesCatalog';
import { WhiteboardTemplateIllustration } from './WhiteboardTemplateIllustration';
import { cn } from '@/lib/utils';

interface WhiteboardAllTemplatesViewProps {
  searchQuery: string;
  isPreparing?: boolean;
  preparingId?: string | null;
  onSelectTemplate: (template: WhiteboardTemplateItem) => void;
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

/** Dedicated Templates directory with borderless gliding category tabs matching Docs & PDF. */
export const WhiteboardAllTemplatesView: React.FC<WhiteboardAllTemplatesViewProps> = ({
  searchQuery,
  isPreparing = false,
  preparingId = null,
  onSelectTemplate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<WhiteboardTemplateCategory>('all');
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
  const filtered = WHITEBOARD_TEMPLATES.filter((tmpl) => {
    if (selectedCategory !== 'all' && tmpl.category !== selectedCategory) return false;
    if (!query) return true;
    return (
      tmpl.label.toLowerCase().includes(query) ||
      tmpl.shortHint.toLowerCase().includes(query) ||
      tmpl.description.toLowerCase().includes(query)
    );
  });

  return (
    <div className="flex-1 flex flex-col select-none">
      {/* Borderless Gliding Category Tabs */}
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="relative inline-flex items-center gap-1 overflow-x-auto max-w-full no-scrollbar">
          {pillStyle.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 rounded-lg bg-slate-900/[0.06] dark:bg-white/[0.09] transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
              style={{ left: pillStyle.left, width: pillStyle.width }}
            />
          )}
          {WHITEBOARD_TEMPLATE_CATEGORIES.map((cat) => {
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
                    ? 'font-medium text-on-surface'
                    : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
          {filtered.length} {filtered.length === 1 ? 'template' : 'templates'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.055] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] px-6 py-14 text-center">
          <p className="text-xs font-semibold text-on-surface">
            No templates matching &ldquo;{searchQuery}&rdquo;
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            Try another keyword or switch back to All.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4">
          {filtered.map((tmpl, idx) => {
            const Icon = tmpl.icon;
            const span = getBalancedRowSpan(idx, filtered.length);
            const isItemPreparing = isPreparing && preparingId === tmpl.id;
            return (
              <button
                key={tmpl.id}
                type="button"
                disabled={isPreparing}
                onClick={() => onSelectTemplate(tmpl)}
                className={cn(
                  'group p-5 rounded-2xl text-left cursor-pointer select-none outline-none transition-all duration-200 flex flex-col justify-between bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2b2b31] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.05)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:shadow-[0_12px_30px_-12px_rgba(15,23,42,0.12)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-60',
                  span
                )}
              >
                <div className="rounded-xl bg-[#fdfaf5] dark:bg-[#26221b] py-4 mb-4 flex items-center justify-center">
                  <WhiteboardTemplateIllustration
                    templateId={tmpl.id}
                    FallbackIcon={Icon}
                  />
                </div>

                <div className="space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isItemPreparing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500 shrink-0" />
                      ) : (
                        <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 stroke-[1.85]" />
                      )}
                      <h3 className="text-[13px] font-semibold text-on-surface tracking-[-0.01em] truncate">
                        {isItemPreparing ? 'Creating...' : tmpl.label}
                      </h3>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-all shrink-0" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {tmpl.description}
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
