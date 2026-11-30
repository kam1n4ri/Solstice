import React from 'react';
import { GripVertical, X, Check, Loader2, RotateCcw, Info } from 'lucide-react';
import { OrganizeFile, OrganizePage } from './PdfOrganizeTypes';

interface PdfOrganizeSidebarProps {
  files: OrganizeFile[];
  pages: OrganizePage[];
  initialPageCount: number;
  onRemoveFile: (fileId: string) => void;
  onResetAll: () => void;
  onOrganize: () => void;
  onCancel: () => void;
  isProcessing: boolean;
  error: string | null;
}

export const PdfOrganizeSidebar: React.FC<PdfOrganizeSidebarProps> = ({
  files,
  pages,
  initialPageCount,
  onRemoveFile,
  onResetAll,
  onOrganize,
  onCancel,
  isProcessing,
  error,
}) => {
  const rotatedCount = pages.filter((p) => p.rotation !== 0).length;
  const deletedCount = Math.max(0, initialPageCount - pages.length);

  return (
    <aside className="w-72 sm:w-80 h-full border-l border-outline-variant/20 bg-surface-container-low/70 flex flex-col flex-shrink-0 z-20 select-none font-sans shadow-[-4px_0_16px_rgba(0,0,0,0.03)]">
      {/* 1. Files Section Header */}
      <div className="p-4 border-b border-outline-variant/20 bg-surface-container-lowest/60">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-on-surface tracking-tight">Files</span>
          <button
            type="button"
            onClick={onResetAll}
            className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:underline cursor-pointer flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset all</span>
          </button>
        </div>

        {/* Files Inset List */}
        <div className="space-y-2 mt-2 max-h-40 overflow-y-auto custom-scrollbar">
          {files.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/35 border border-rose-200/70 dark:border-rose-800/50 text-on-surface text-xs shadow-2xs group"
            >
              <div className="flex items-center gap-2 truncate pr-2">
                <GripVertical className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span className="font-mono font-bold text-rose-700 dark:text-rose-300 shrink-0">{file.prefix}:</span>
                <span className="truncate font-medium text-on-surface" title={file.name}>
                  {file.name}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-container-lowest text-on-surface-variant border border-outline-variant/25">
                  {file.pageCount}p
                </span>
                {files.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveFile(file.id)}
                    className="p-1 rounded-md text-on-surface-variant hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-100/60 dark:hover:bg-rose-900/40 transition-colors cursor-pointer"
                    title="Remove file"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Scrollable Body: Configuration & Statistics */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Document Status Card */}
        <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/25 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">Total Pages:</span>
            <span className="font-bold text-on-surface">{pages.length}</span>
          </div>
          {rotatedCount > 0 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface-variant">Rotated Pages:</span>
              <span className="font-semibold text-rose-700 dark:text-rose-300">{rotatedCount}</span>
            </div>
          )}
          {deletedCount > 0 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface-variant">Deleted Pages:</span>
              <span className="font-semibold text-rose-700 dark:text-rose-300">{deletedCount}</span>
            </div>
          )}
        </div>

        {/* In-Place Progressive Pipeline Note */}
        <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-800/40 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-rose-500 dark:text-rose-300 shrink-0 mt-0.5" />
          <p className="text-[11px] text-on-surface-variant leading-relaxed">
            Changes apply directly to this working document. To save a finalized copy anywhere on your computer, use <strong className="text-rose-800 dark:text-rose-200 font-semibold">Export</strong> in the top right.
          </p>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/50 text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
            {error}
          </div>
        )}
      </div>

      {/* 3. Action Footer (Apply Changes Button) */}
      <div className="p-4 border-t border-outline-variant/20 bg-surface-container-lowest/80 flex flex-col gap-2 shrink-0">
        <button
          type="button"
          disabled={pages.length === 0 || isProcessing}
          onClick={onOrganize}
          className="w-full py-2.5 px-5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/45 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 border border-rose-200/70 dark:border-rose-800/50 font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Applying Changes...</span>
            </>
          ) : (
            <>
              <span>Apply Changes</span>
              <Check className="w-3.5 h-3.5" />
            </>
          )}
        </button>

        <button
          type="button"
          disabled={isProcessing}
          onClick={onCancel}
          className="w-full py-2 px-4 rounded-xl text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors text-center cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </aside>
  );
};
