import React, { useEffect, useMemo } from 'react';
import { FolderOpen } from 'lucide-react';
import { ActivePdfDocument } from '../../PdfContainer';
import { PdfToolHeader } from '../shared/PdfToolHeader';
import { PdfToolDropzone } from '../shared/PdfToolDropzone';
import { PdfToImagesControls } from './PdfToImagesControls';
import { PdfToImagesPageCard } from './PdfToImagesPageCard';
import { PdfToImagesResultView } from './PdfToImagesResultView';
import { usePdfToImages } from './usePdfToImages';

interface PdfToImagesViewProps {
  currentDocument?: ActivePdfDocument | null;
  onClose: () => void;
  onActiveChange?: (active: boolean) => void;
}

/** PDF-to-Images workspace with shared blush dropzone, lazy page picker grid, and batch export. */
export const PdfToImagesView: React.FC<PdfToImagesViewProps> = ({
  currentDocument,
  onClose,
  onActiveChange,
}) => {
  const {
    fileData, fileName, docProxy, totalPages, selectedPages, setSelectedPages,
    format, setFormat, scaleFactor, setScaleFactor, isProcessing, progressMsg,
    error, isDragOver, setIsDragOver, renderedImages, savedFolder,
    handleSelectPdf, handleDropFiles, handlePickRecent, handleTogglePage,
    handleConvert, handleSaveAllToFolder, handleDownloadSingle, resetResults,
    cancelConvert,
  } = usePdfToImages(currentDocument);

  const isActive = Boolean(fileData || renderedImages);
  const selectedSet = useMemo(() => new Set(selectedPages), [selectedPages]);

  useEffect(() => {
    onActiveChange?.(isActive);
  }, [isActive, onActiveChange]);

  if (renderedImages) {
    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <PdfToolHeader title="PDF to Images" fileName={fileName} onClose={onClose} />
        <PdfToImagesResultView
          images={renderedImages}
          isProcessing={isProcessing}
          savedFolder={savedFolder}
          onSaveAll={handleSaveAllToFolder}
          onDownloadSingle={handleDownloadSingle}
          onReset={resetResults}
          onClose={onClose}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#f6f8fb] dark:bg-[#1b1b1e]">
      {isActive && (
        <PdfToolHeader
          title="PDF to Images"
          fileName={
            totalPages > 0
              ? `${fileName} (${totalPages} ${totalPages === 1 ? 'page' : 'pages'})`
              : fileName
          }
          onClose={onClose}
          rightAction={
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleSelectPdf}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
              <span>Change PDF</span>
            </button>
          }
        />
      )}

      {!fileData ? (
        <PdfToolDropzone
          title="Select a PDF to export as images"
          description="Render every PDF page or pick specific pages as crisp PNG or JPEG graphics."
          buttonLabel="Select PDF"
          compactTop
          isDragOver={isDragOver}
          error={error}
          onSelectFile={handleSelectPdf}
          onDropFiles={handleDropFiles}
          onDragChange={setIsDragOver}
          onPickRecent={handlePickRecent}
        />
      ) : (
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 pb-14 custom-scrollbar">
          <div className="pt-4">
            <PdfToImagesControls
              totalPages={totalPages}
              selectedCount={selectedPages.length}
              format={format}
              setFormat={setFormat}
              scaleFactor={scaleFactor}
              setScaleFactor={setScaleFactor}
              isProcessing={isProcessing}
              progressMsg={progressMsg}
              onSelectAll={() =>
                setSelectedPages(Array.from({ length: totalPages }, (_, i) => i + 1))
              }
              onClearSelection={() => setSelectedPages([])}
              onConvert={handleConvert}
              onCancelConvert={cancelConvert}
            />
          </div>

          {error && (
            <div className="max-w-6xl mx-auto mt-3 px-3.5 py-2 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="max-w-6xl mx-auto pt-6 grid grid-cols-[repeat(auto-fill,minmax(175px,1fr))] gap-5">
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <PdfToImagesPageCard
                key={pageNum}
                pageNumber={pageNum}
                docProxy={docProxy}
                isSelected={selectedSet.has(pageNum)}
                onToggle={handleTogglePage}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
