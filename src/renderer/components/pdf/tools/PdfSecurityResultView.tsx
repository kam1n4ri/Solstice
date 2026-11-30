import React from 'react';
import { CheckCircle2, FileText, FolderCheck } from 'lucide-react';

interface PdfSecurityResultViewProps {
  result: {
    msg: string;
    filePath: string;
    fileName: string;
    data?: Uint8Array;
  };
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
}

export const PdfSecurityResultView: React.FC<PdfSecurityResultViewProps> = ({
  result,
  onOpenDocument,
}) => {
  return (
    <div className="py-6 text-center flex flex-col items-center animate-in zoom-in-95 duration-150">
      <div className="w-12 h-12 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mb-3">
        <CheckCircle2 className="w-6 h-6" />
      </div>
      <h4 className="text-sm font-bold text-on-surface">Security Updated!</h4>
      <p className="text-xs text-on-surface-variant mt-1 max-w-sm">{result.msg}</p>

      <div className="flex items-center gap-3 mt-6">
        {result.data && (
          <button
            onClick={() => onOpenDocument(result.filePath, result.data!, result.fileName)}
            className="px-4 py-2 rounded-xl bg-rose-50/90 dark:bg-rose-950/45 border border-rose-200/70 dark:border-rose-800/50 hover:bg-rose-100/80 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-200 font-semibold text-xs transition-colors flex items-center gap-2 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>Open in Reader</span>
          </button>
        )}
        <button
          onClick={() => window.solsticeAPI?.revealInFolder?.(result.filePath)}
          className="px-4 py-2 rounded-xl bg-surface-container-low border border-outline-variant/30 hover:bg-surface-container text-on-surface font-semibold text-xs transition-colors flex items-center gap-2 cursor-pointer"
        >
          <FolderCheck className="w-4 h-4 text-on-surface-variant" />
          <span>Reveal in Folder</span>
        </button>
      </div>
    </div>
  );
};
