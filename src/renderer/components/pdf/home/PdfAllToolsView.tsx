import React from 'react';
import {
  Layers,
  Scissors,
  Grid,
  Stamp,
  Hash,
  Image as ImageIcon,
  Shield,
  ArrowUpRight,
} from 'lucide-react';

interface PdfAllToolsViewProps {
  searchQuery: string;
  onOpenTool: (toolId: string) => void;
}

const ALL_TOOLS = [
  {
    id: 'merge',
    name: 'Merge PDF',
    description: 'Combine multiple PDFs into one file in your chosen order',
    icon: Layers,
  },
  {
    id: 'split',
    name: 'Split PDF',
    description: 'Extract page ranges or split every page into separate files',
    icon: Scissors,
  },
  {
    id: 'organize',
    name: 'Organize Pages',
    description: 'Reorder pages visually, rotate 90°, or delete unwanted pages',
    icon: Grid,
  },
  {
    id: 'convert',
    name: 'Images & PDF',
    description: 'Turn JPG or PNG photos into PDFs, or export PDF pages as images',
    icon: ImageIcon,
  },
  {
    id: 'watermark',
    name: 'Watermark PDF',
    description: 'Add subtle diagonal or centered text watermarks offline',
    icon: Stamp,
  },
  {
    id: 'page-numbers',
    name: 'Page Numbers',
    description: 'Stamp clean page numbers across headers or footers',
    icon: Hash,
  },
  {
    id: 'security',
    name: 'Protect & Unlock',
    description: 'Add password encryption or unlock existing protected PDFs',
    icon: Shield,
  },
];

export const PdfAllToolsView: React.FC<PdfAllToolsViewProps> = ({
  searchQuery,
  onOpenTool,
}) => {
  const query = searchQuery.trim().toLowerCase();
  const filteredTools = query
    ? ALL_TOOLS.filter(
        (t) =>
          t.name.toLowerCase().includes(query) ||
          t.description.toLowerCase().includes(query)
      )
    : ALL_TOOLS;

  return (
    <div className="flex-1 flex flex-col">
      {filteredTools.length === 0 ? (
        <div className="text-center py-16 rounded-2xl bg-surface-container-low/45 border border-outline-variant/20 text-outline text-xs">
          No tools found matching &ldquo;{searchQuery}&rdquo;
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTools.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onOpenTool(tool.id)}
                className="group p-5 rounded-2xl bg-surface-container-lowest dark:bg-surface-container/70 dark:hover:bg-surface-container/95 border border-outline-variant/30 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.06)] hover:border-rose-200/80 dark:hover:border-rose-800/50 hover:-translate-y-0.5 transition-all flex flex-col justify-between text-left cursor-pointer active:scale-[0.99]"
              >
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="w-9 h-9 rounded-xl bg-rose-50/75 dark:bg-rose-950/40 border border-rose-200/50 dark:border-rose-800/40 text-rose-600/90 dark:text-rose-300 flex items-center justify-center transition-transform group-hover:scale-105">
                      <Icon className="w-4 h-4 stroke-[1.9]" />
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-outline group-hover:text-on-surface group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                  </div>

                  <h3 className="text-sm font-semibold text-on-surface tracking-tight mb-1">
                    {tool.name}
                  </h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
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
