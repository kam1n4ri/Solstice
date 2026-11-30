import React from 'react';
import { ArrowLeft, FolderOpen } from 'lucide-react';

interface PdfSecurityHeaderProps {
  onClose: () => void;
  fileName?: string;
  hasFile: boolean;
  onSelectFile: () => void;
}

export const PdfSecurityHeader: React.FC<PdfSecurityHeaderProps> = ({
  onClose,
  fileName,
  hasFile,
  onSelectFile,
}) => {
  return (
    <div className="h-12 px-6 border-b border-outline-variant/20 bg-surface-container-lowest/90 backdrop-blur-md flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          title="Back to PDF Home (Esc)"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-on-surface">PDF Security & Encryption</span>
          {fileName && (
            <>
              <span className="text-xs text-on-surface-variant">·</span>
              <span className="text-xs font-medium text-on-surface-variant truncate max-w-sm">{fileName}</span>
            </>
          )}
        </div>
      </div>

      {hasFile && (
        <button
          type="button"
          onClick={onSelectFile}
          className="px-3 py-1.5 rounded-xl border border-outline-variant/30 hover:bg-surface-container text-xs font-medium text-on-surface-variant hover:text-on-surface flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Upload Different PDF</span>
        </button>
      )}
    </div>
  );
};
