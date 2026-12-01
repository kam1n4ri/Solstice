import React from 'react';
import { ArrowRight } from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';

interface HubQuickRecentsProps {
  files: RecentFileRecord[];
  onOpenFile: (tool: ToolId, filePath: string) => void;
  onViewAll: () => void;
}

const TOOL_BRAND: Record<string, { text: string; colorCls: string }> = {
  docs: {
    text: 'docs',
    colorCls: 'text-blue-600/90 dark:text-blue-400',
  },
  pdf: {
    text: 'pdf',
    colorCls: 'text-rose-500/90 dark:text-rose-400',
  },
  whiteboard: {
    text: 'whiteboard',
    colorCls: 'text-amber-600/90 dark:text-amber-400',
  },
  photo: {
    text: 'photo',
    colorCls: 'text-fuchsia-700/80 dark:text-fuchsia-300/90',
  },
};

function formatModified(timestamp: number): string {
  if (!timestamp) return 'Recently';
  const diffDays = Math.floor((Date.now() - timestamp) / 86_400_000);
  if (diffDays <= 0) {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diffDays === 1) return 'Yesterday';
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const HubQuickRecents: React.FC<HubQuickRecentsProps> = ({
  files,
  onOpenFile,
  onViewAll,
}) => {
  return (
    <section className="flex flex-col">
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-xs font-semibold text-on-surface-variant tracking-wide uppercase">
          Recent Files
        </h2>
        {files.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
          >
            <span>See all</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        )}
      </div>

      {files.length === 0 ? (
        <div className="rounded-2xl bg-surface-container-low/50 dark:bg-surface-container/40 border border-transparent dark:border-white/[0.06] px-4 py-8 text-center text-xs text-outline">
          Files you open or create in Docs, PDF, or Whiteboard will show up here.
        </div>
      ) : (
        <div className="divide-y divide-outline-variant/15">
          {files.slice(0, 6).map((file) => {
            const brand = TOOL_BRAND[file.tool] || TOOL_BRAND.docs;
            return (
              <button
                key={file.filePath}
                type="button"
                onClick={() => onOpenFile(file.tool, file.filePath)}
                className="group w-full flex items-center justify-between gap-4 px-2.5 py-2.5 rounded-xl hover:bg-surface-container-low/80 dark:hover:bg-surface-container/65 transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300/70"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-20 shrink-0 font-caveat text-lg font-bold lowercase tracking-wide leading-none whitespace-nowrap select-none ${brand.colorCls}`}
                  >
                    {brand.text}
                  </span>
                  <p className="text-xs font-medium text-on-surface truncate">
                    {file.fileName}
                  </p>
                </div>

                <span className="text-[11px] text-outline font-mono shrink-0">
                  {formatModified(file.lastModified)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
