import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  Image,
  PenTool,
} from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';

interface HubQuickRecentsProps {
  files: RecentFileRecord[];
  onOpenFile: (tool: ToolId, filePath: string) => void;
  onViewAll: () => void;
}

const TOOL_META: Record<
  string,
  { label: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  docs: { label: 'Docs', Icon: FileText },
  pdf: { label: 'PDF', Icon: BookOpen },
  whiteboard: { label: 'Board', Icon: PenTool },
  photo: { label: 'Photo', Icon: Image },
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
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-xs font-medium text-on-surface-variant">
          Recent Files
        </h2>
        {files.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer outline-none"
          >
            <span>See all</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        )}
      </div>

      {files.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#191d29] border border-slate-900/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_22px_-8px_rgba(15,23,42,0.06)] px-4 py-6 text-center text-xs text-outline">
          <span>
            Files you open or create in Docs, PDF, Whiteboard, or Photo will show up here.
          </span>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#191d29] border border-slate-900/[0.055] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_22px_-8px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.05)] divide-y divide-slate-900/[0.045] dark:divide-white/[0.07] overflow-hidden">
          {files.slice(0, 6).map((file) => {
            const meta = TOOL_META[file.tool] || TOOL_META.docs;
            const Icon = meta.Icon;
            return (
              <div
                key={file.filePath}
                role="button"
                tabIndex={0}
                onClick={() => onOpenFile(file.tool, file.filePath)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenFile(file.tool, file.filePath);
                  }
                }}
                className="group w-full flex items-center justify-between gap-4 px-5 py-3.5 cursor-pointer text-left hover:bg-slate-50/85 dark:hover:bg-white/[0.04] active:scale-[0.998] transition-colors outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-outline/50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
                  <p className="text-[13px] font-medium text-on-surface truncate">
                    {file.fileName}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100/85 dark:bg-white/[0.07] border border-slate-900/[0.05] dark:border-white/[0.09]">
                    {meta.label}
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {formatModified(file.lastModified)}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
