import React from 'react';
import { FolderOpen } from 'lucide-react';
import { ActivePdfDocument } from '../PdfContainer';
import { usePdfSplitState } from './split/usePdfSplitState';
import { PdfSplitControls } from './split/PdfSplitControls';
import { PdfSplitPageCard } from './split/PdfSplitPageCard';
import { PdfSplitCutLine } from './split/PdfSplitCutLine';
import { PdfSplitResultView } from './split/PdfSplitResultView';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';

interface PdfSplitToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

/** Clean, human-friendly Split PDF studio with Visual Cuts, Pick Pages, and Every Page modes. */
export const PdfSplitTool: React.FC<PdfSplitToolProps> = ({
  onClose,
  onOpenDocument,
  currentDocument,
}) => {
  const {
    fileData,
    setFileData,
    setFilePath,
    fileName,
    totalPages,
    docProxy,
    mode,
    setMode,
    cutAfterPages,
    cutGroups,
    customGroups,
    customRangeText,
    setCustomRangeText,
    selectedPageSet,
    isDragOver,
    setIsDragOver,
    isProcessing,
    error,
    splitResults,
    setSplitResults,
    toggleCutAfterPage,
    applyHalfSplit,
    applyIntervalCuts,
    clearCuts,
    toggleCustomPage,
    handleSelectFile,
    handleDropFiles,
    handlePickRecent,
    handleSplit,
  } = usePdfSplitState({ currentDocument });

  const cutSet = new Set(cutAfterPages);
  const activeGroups = mode === 'cuts' ? cutGroups : customGroups;

  const partStartMap = new Map<number, number>();
  if (mode === 'cuts') {
    cutGroups.forEach((g) => partStartMap.set(g.fromPage, g.index));
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="Split PDF"
        fileName={
          fileData && !splitResults
            ? `${fileName} (${totalPages} ${totalPages === 1 ? 'page' : 'pages'})`
            : undefined
        }
        onClose={onClose}
        rightAction={
          fileData && !splitResults ? (
            <button
              type="button"
              onClick={handleSelectFile}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
              <span>Change PDF</span>
            </button>
          ) : undefined
        }
      />

      {splitResults ? (
        <PdfSplitResultView
          files={splitResults}
          onReset={() => {
            setSplitResults(null);
            setFileData(null);
            setFilePath(null);
          }}
          onClose={onClose}
          onOpenDocument={onOpenDocument}
        />
      ) : !fileData ? (
        <PdfToolDropzone
          title="Select a PDF to split"
          description="Cut a document into parts visually, pull out specific pages, or split every page into its own PDF."
          buttonLabel="Select PDF"
          isDragOver={isDragOver}
          error={error}
          onSelectFile={handleSelectFile}
          onDropFiles={handleDropFiles}
          onDragChange={setIsDragOver}
          onPickRecent={handlePickRecent}
        />
      ) : (
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 pb-14 custom-scrollbar">
          <div className="pt-4">
            <PdfSplitControls
              mode={mode}
              onSetMode={setMode}
              totalPages={totalPages}
              cutCount={cutAfterPages.length}
              outputCount={mode === 'every-page' ? totalPages : activeGroups.length}
              customRangeText={customRangeText}
              onCustomRangeChange={setCustomRangeText}
              onApplyHalfSplit={applyHalfSplit}
              onApplyIntervalCuts={applyIntervalCuts}
              onClearCuts={clearCuts}
              isProcessing={isProcessing}
              onSplit={handleSplit}
            />
          </div>

          {/* Live Output Summary Strip */}
          <div className="max-w-6xl mx-auto mt-3.5 flex flex-wrap items-center justify-between gap-2">
            {mode !== 'every-page' ? (
              <div className="flex items-center gap-2 flex-wrap text-xs">
                <span className="text-slate-400 dark:text-slate-500">
                  {activeGroups.length === 0
                    ? 'Click pages below to pick what to extract'
                    : mode === 'cuts' && cutAfterPages.length === 0
                    ? 'Hover or click between pages below to place a cut line'
                    : `Outputs ${activeGroups.length} ${activeGroups.length === 1 ? 'PDF' : 'PDFs'}:`}
                </span>

                {!(mode === 'cuts' && cutAfterPages.length === 0) &&
                  activeGroups.slice(0, 8).map((g) => (
                    <span
                      key={`${g.index}-${g.fromPage}-${g.toPage}`}
                      className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent text-[11px] font-medium text-on-surface"
                    >
                      Part {g.index} · {g.label}
                    </span>
                  ))}

                {activeGroups.length > 8 && (
                  <span className="text-[11px] text-slate-400">
                    +{activeGroups.length - 8} more
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Every page will become its own PDF ({totalPages} files total).
              </span>
            )}

            {error && (
              <div className="px-3 py-1.5 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}
          </div>

          {/* Visual Page Row */}
          <div className="max-w-6xl mx-auto pt-6 flex flex-wrap gap-y-6 gap-x-2 items-center">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const pageNum = idx + 1;
              const isLastPage = pageNum === totalPages;
              const isCutAfter = cutSet.has(pageNum);

              return (
                <React.Fragment key={pageNum}>
                  <PdfSplitPageCard
                    pageIndex={idx}
                    docProxy={docProxy}
                    mode={mode}
                    partNumber={partStartMap.get(pageNum)}
                    isSelected={selectedPageSet.has(pageNum)}
                    isLastPage={isLastPage}
                    isCutAfter={isCutAfter}
                    onCardClick={
                      mode === 'custom' ? () => toggleCustomPage(pageNum) : undefined
                    }
                    onToggleCutAfter={
                      mode === 'cuts' && !isLastPage
                        ? () => toggleCutAfterPage(pageNum)
                        : undefined
                    }
                  />

                  {mode === 'cuts' && !isLastPage && (
                    <PdfSplitCutLine
                      pageNumber={pageNum}
                      isCut={isCutAfter}
                      partNumber={isCutAfter ? partStartMap.get(pageNum + 1) : undefined}
                      onToggleCut={toggleCutAfterPage}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
