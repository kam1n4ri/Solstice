import React from 'react';
import { ArrowUpRight, CheckCircle2, FolderOpen, X } from 'lucide-react';
import { RecipeRunResult, ToolId } from '@shared/types';

interface RecipeRunResultBannerProps {
  recipeName: string;
  result: RecipeRunResult;
  onOpenOutput: (tool: ToolId, filePath: string) => void;
  onRevealPath: (filePath: string) => void;
  onDismiss: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const RecipeRunResultBanner: React.FC<RecipeRunResultBannerProps> = ({
  recipeName,
  result,
  onOpenOutput,
  onRevealPath,
  onDismiss,
}) => {
  return (
    <div className="rounded-2xl bg-white border border-slate-900/[0.07] shadow-[0_12px_36px_-10px_rgba(15,23,42,0.12)] p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-[#141416] shrink-0" />
          <div>
            <p className="text-[13px] font-semibold text-[#141416]">
              {recipeName} finished
            </p>
            <p className="text-[11.5px] text-slate-500">
              {result.outputs.length}{' '}
              {result.outputs.length === 1 ? 'output created' : 'outputs created'} · Next counter:{' '}
              {result.nextCounter}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss result"
          className="p-1 rounded-lg text-slate-400 hover:text-[#141416] hover:bg-slate-900/[0.05] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="divide-y divide-slate-900/[0.06] rounded-xl bg-[#f6f8fb] overflow-hidden">
        {result.outputs.map((out, idx) => (
          <div
            key={`${out.filePath}-${idx}`}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-[#141416] truncate">{out.fileName}</p>
              <p className="text-[11px] text-slate-500 truncate">
                {formatSize(out.fileSize)}
                {out.exportedPath ? ' · Also exported to chosen folder' : ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {(out.tool === 'pdf' || out.tool === 'docs') && (
                <button
                  type="button"
                  onClick={() => onOpenOutput(out.tool as ToolId, out.filePath)}
                  className="h-7 px-2.5 rounded-lg bg-white hover:bg-slate-50 text-[11.5px] font-medium text-[#141416] shadow-[0_1px_2px_rgba(15,23,42,0.06)] inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Open</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onRevealPath(out.exportedPath || out.filePath)}
                title="Show in folder"
                className="h-7 px-2.5 rounded-lg hover:bg-slate-900/[0.06] text-[11.5px] text-slate-600 hover:text-[#141416] inline-flex items-center gap-1 cursor-pointer"
              >
                <FolderOpen className="h-3 w-3" />
                <span>Folder</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
