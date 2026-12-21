import React from 'react';
import { ArrowRight, ArrowUpRight, Loader2 } from 'lucide-react';
import {
  WHITEBOARD_TEMPLATES,
  WhiteboardTemplateItem,
  FEATURED_WHITEBOARD_TEMPLATE_IDS,
} from './WhiteboardTemplatesCatalog';
import { WhiteboardTemplateIllustration } from './WhiteboardTemplateIllustration';

interface WhiteboardTemplatesStripProps {
  searchQuery?: string;
  isPreparing?: boolean;
  preparingId?: string | null;
  onSelectTemplate: (template: WhiteboardTemplateItem) => void;
  onOpenAllTemplates: () => void;
}

const FEATURED_TEMPLATES = FEATURED_WHITEBOARD_TEMPLATE_IDS.map((id) =>
  WHITEBOARD_TEMPLATES.find((t) => t.id === id)
).filter((t): t is WhiteboardTemplateItem => Boolean(t));

/** Quick-launch showcase for starter board templates matching Docs & PDF Home. */
export const WhiteboardTemplatesStrip: React.FC<WhiteboardTemplatesStripProps> = ({
  searchQuery = '',
  isPreparing = false,
  preparingId = null,
  onSelectTemplate,
  onOpenAllTemplates,
}) => {
  const q = searchQuery.trim().toLowerCase();
  const visibleTemplates = q
    ? WHITEBOARD_TEMPLATES.filter(
        (t) =>
          t.label.toLowerCase().includes(q) ||
          t.shortHint.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      )
    : FEATURED_TEMPLATES;

  if (visibleTemplates.length === 0) return null;

  return (
    <section className="mb-8 select-none">
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-on-surface">
            {q ? 'Matching Templates' : 'Start from a Template'}
          </h2>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {q ? visibleTemplates.length : WHITEBOARD_TEMPLATES.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenAllTemplates}
          className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer group"
        >
          <span>All {WHITEBOARD_TEMPLATES.length} templates</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {visibleTemplates.map((tmpl) => {
          const Icon = tmpl.icon;
          const isItemPreparing = isPreparing && preparingId === tmpl.id;
          return (
            <button
              key={tmpl.id}
              type="button"
              disabled={isPreparing}
              onClick={() => onSelectTemplate(tmpl)}
              className="solstice-glass-elevated group p-4 rounded-2xl text-left cursor-pointer select-none outline-none transition-all duration-200 flex flex-col justify-between bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2b2b31] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.05)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.11)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] hover:-translate-y-0.5 active:scale-[0.99] disabled:opacity-60"
            >
              <div className="flex items-center justify-center pb-3">
                <WhiteboardTemplateIllustration
                  templateId={tmpl.id}
                  compact
                  FallbackIcon={Icon}
                />
              </div>

              <div className="space-y-0.5 min-w-0">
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
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                  {tmpl.shortHint}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
