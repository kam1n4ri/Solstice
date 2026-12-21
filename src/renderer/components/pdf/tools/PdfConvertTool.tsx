import React, { useState } from 'react';
import { ActivePdfDocument } from '../PdfContainer';
import { PdfImagesToPdfView } from './convert/PdfImagesToPdfView';
import { PdfToImagesView } from './convert/PdfToImagesView';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { cn } from '@/lib/utils';

interface PdfConvertToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

/** Standalone Images <-> PDF converter. Shows mode toggle only on the landing screen. */
export const PdfConvertTool: React.FC<PdfConvertToolProps> = ({
  onClose,
  onOpenDocument,
  currentDocument,
}) => {
  const [activeTab, setActiveTab] = useState<'images-to-pdf' | 'pdf-to-images'>(
    currentDocument ? 'pdf-to-images' : 'images-to-pdf'
  );
  const [isWorkspaceActive, setIsWorkspaceActive] = useState<boolean>(Boolean(currentDocument));

  const switchTab = (next: 'images-to-pdf' | 'pdf-to-images') => {
    setActiveTab(next);
    setIsWorkspaceActive(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      {!isWorkspaceActive && (
        <>
          <PdfToolHeader title="Images & PDF" onClose={onClose} />

          <div className="shrink-0 flex justify-center px-6 pt-6 pb-2 bg-[#f6f8fb] dark:bg-[#1b1b1e]">
            <div
              role="tablist"
              aria-label="Conversion mode"
              className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-[#252529] shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none"
            >
              {[
                { id: 'images-to-pdf' as const, label: 'Images to PDF' },
                { id: 'pdf-to-images' as const, label: 'PDF to Images' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => switchTab(tab.id)}
                  className={cn(
                    'px-4 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap',
                    activeTab === tab.id
                      ? 'bg-white dark:bg-[#35353d] text-[#141416] dark:text-[#f2f2f6] font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none'
                      : 'text-slate-500 dark:text-[#9696a2] hover:text-[#141416] dark:hover:text-[#f2f2f6] font-medium'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {activeTab === 'images-to-pdf' ? (
        <PdfImagesToPdfView
          onClose={onClose}
          onOpenDocument={onOpenDocument}
          onActiveChange={setIsWorkspaceActive}
        />
      ) : (
        <PdfToImagesView
          currentDocument={currentDocument}
          onClose={onClose}
          onActiveChange={setIsWorkspaceActive}
        />
      )}
    </div>
  );
};
