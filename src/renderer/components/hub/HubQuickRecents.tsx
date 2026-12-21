import React from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, FileText, Image, PenTool } from 'lucide-react';
import { RecentFileRecord, ToolId } from '@shared/types';
import { HubFilePreviewStage } from './files/HubFilePreviewStage';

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
  const recentSlice = files.slice(0, 4);

  return (
    <section className="flex flex-col pt-7 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold text-on-surface">Recent Files</h2>
          {files.length > 0 && (
            <span className="text-[11px] text-slate-400 dark:text-[#7a7a86]">
              {files.length}
            </span>
          )}
        </div>

        {files.length > 0 && (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer outline-none"
          >
            <span>See all</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {files.length === 0 ? (
        <div className="rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.055] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] px-6 py-8 text-center text-xs text-slate-400 dark:text-[#82828e]">
          Files you open or create in Docs, PDF, Whiteboard, or Photo will appear here.
        </div>
      ) : recentSlice.length === 1 ? (
        (() => {
          const file = recentSlice[0];
          const meta = TOOL_META[file.tool] || TOOL_META.docs;
          const Icon = meta.Icon;
          return (
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenFile(file.tool, file.filePath)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenFile(file.tool, file.filePath);
                }
              }}
              className="solstice-glass-elevated group flex flex-col sm:flex-row overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2a2a2f] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.06)] hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.32)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] hover:-translate-y-0.5 active:scale-[0.992] transition-all duration-200 cursor-pointer outline-none"
            >
              <div className="w-full sm:w-52 h-36 sm:h-32 shrink-0 overflow-hidden">
                <HubFilePreviewStage file={file} />
              </div>

              <div className="flex-1 min-w-0 px-5 py-4 flex items-center justify-between gap-4 border-t sm:border-t-0 sm:border-l border-slate-900/[0.045] dark:border-white/[0.05]">
                <div className="min-w-0 space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-slate-900/[0.045] dark:bg-[#313138] text-slate-600 dark:text-[#c2c2cc]">
                    <Icon className="h-3 w-3" />
                    <span>{meta.label}</span>
                  </span>
                  <p className="text-sm font-semibold text-on-surface truncate">{file.fileName}</p>
                  <p className="text-xs text-slate-400 dark:text-[#868692]">
                    Last opened {formatModified(file.lastModified)}
                  </p>
                </div>

                <span className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#313138] text-xs font-medium text-on-surface group-hover:bg-slate-900/[0.05] dark:group-hover:bg-[#3b3b44] transition-colors shrink-0">
                  <span>Resume</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          );
        })()
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recentSlice.map((file) => {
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
                className="solstice-glass-elevated group flex flex-col overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-[#252529] dark:hover:bg-[#2a2a2f] border border-slate-900/[0.055] hover:border-slate-900/[0.11] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_8px_22px_-10px_rgba(15,23,42,0.06)] hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.32)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.44)] hover:-translate-y-0.5 active:scale-[0.988] transition-all duration-200 cursor-pointer text-left outline-none"
              >
                <div className="h-32 w-full overflow-hidden">
                  <HubFilePreviewStage file={file} />
                </div>

                <div className="px-3.5 py-3 flex items-center justify-between gap-2 border-t border-slate-900/[0.045] dark:border-white/[0.05]">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-on-surface truncate">
                      {file.fileName}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-[#868692] mt-0.5">
                      {formatModified(file.lastModified)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-400 dark:text-[#8c8c98] shrink-0">
                    <Icon className="h-3 w-3" />
                    <span>{meta.label}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
