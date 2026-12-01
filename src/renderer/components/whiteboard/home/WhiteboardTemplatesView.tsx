import React from 'react';
import { ArrowUpRight, PenTool } from 'lucide-react';
import { WHITEBOARD_TEMPLATE_CATALOG, WhiteboardTemplateMeta } from './WhiteboardDeskData';
import { DeskIllustrationPreview } from './WhiteboardDeskIllustrations';

interface WhiteboardTemplatesViewProps {
  searchQuery: string;
  onCreateBlank: () => void;
  onSelectTemplate: (template: WhiteboardTemplateMeta) => void;
}

export const WhiteboardTemplatesView: React.FC<WhiteboardTemplatesViewProps> = ({
  searchQuery,
  onCreateBlank,
  onSelectTemplate,
}) => {
  const q = searchQuery.trim().toLowerCase();
  const filtered = WHITEBOARD_TEMPLATE_CATALOG.filter(
    (t) =>
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.tag.toLowerCase().includes(q)
  );

  return (
    <section className="w-full pt-2 pb-8 select-none">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Always offer Blank Canvas first unless filtered out */}
        {(!q || 'blank canvas freeform'.includes(q)) && (
          <button
            type="button"
            onClick={onCreateBlank}
            className="group w-full text-left bg-amber-50/55 dark:bg-amber-950/25 hover:bg-amber-50/85 dark:hover:bg-amber-950/40 rounded-2xl p-3.5 border border-amber-200/65 dark:border-amber-800/45 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.06)] transition-all duration-200 cursor-pointer flex flex-col items-stretch active:scale-[0.99]"
          >
            <div className="aspect-[16/10] w-full rounded-xl bg-surface-container-lowest/85 border border-amber-200/45 dark:border-amber-800/35 overflow-hidden mb-3 relative bg-[radial-gradient(rgba(148,163,184,0.22)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(148,163,184,0.12)_1px,transparent_1px)] [background-size:12px_12px] flex flex-col items-center justify-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-amber-100/80 dark:bg-amber-900/50 border border-amber-200/60 dark:border-amber-700/45 flex items-center justify-center text-amber-700 dark:text-amber-300">
                <PenTool className="w-[18px] h-[18px]" />
              </div>
              <span className="font-caveat text-base font-semibold text-amber-700/90 dark:text-amber-300 leading-none">
                empty infinite canvas
              </span>
            </div>

            <div className="px-1 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-on-surface group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                Blank Canvas
              </h3>
              <ArrowUpRight className="h-3.5 w-3.5 text-amber-600/80 dark:text-amber-400 opacity-0 group-hover:opacity-100 transition-all shrink-0" />
            </div>
            <p className="px-1 text-xs text-on-surface-variant mt-1 leading-relaxed">
              Start fresh with zero clutter on a clean dotted desk.
            </p>
          </button>
        )}

        {filtered.map((tmpl) => (
          <button
            key={tmpl.id}
            type="button"
            onClick={() => onSelectTemplate(tmpl)}
            className="group w-full text-left bg-surface-container-lowest dark:bg-surface-container/75 dark:hover:bg-surface-container/95 rounded-2xl p-3.5 border border-outline-variant/25 dark:border-white/[0.08] hover:border-amber-200/80 dark:hover:border-amber-700/50 shadow-[0_2px_10px_rgba(15,23,42,0.03)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.04)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.06)] transition-all duration-200 cursor-pointer flex flex-col items-stretch active:scale-[0.99]"
          >
            <div className="aspect-[16/10] w-full rounded-xl bg-surface-container-low/65 border border-outline-variant/20 overflow-hidden mb-3 relative bg-[radial-gradient(rgba(148,163,184,0.22)_1px,transparent_1px)] dark:bg-[radial-gradient(rgba(148,163,184,0.12)_1px,transparent_1px)] [background-size:12px_12px] flex items-center justify-center p-2">
              <DeskIllustrationPreview kind={tmpl.illustration} />
            </div>

            <div className="px-1 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-on-surface group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                {tmpl.title}
              </h3>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50/80 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/50 dark:border-amber-800/40 shrink-0">
                {tmpl.tag}
              </span>
            </div>
            <p className="px-1 text-xs text-on-surface-variant mt-1 leading-relaxed">
              {tmpl.description}
            </p>
          </button>
        ))}

        {filtered.length === 0 && q && !'blank canvas freeform'.includes(q) && (
          <div className="col-span-full bg-surface-container-low/50 border border-outline-variant/25 rounded-2xl p-10 text-center">
            <p className="text-sm font-medium text-on-surface">
              No templates match &ldquo;{searchQuery}&rdquo;.
            </p>
            <p className="text-xs text-outline mt-1">
              Clear your search to see all available board starters.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
