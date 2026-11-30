import React, { useState, useCallback, useEffect, useRef } from 'react';
import { usePdfDocument } from './usePdfDocument';
import { PdfHeader } from './PdfHeader';
import { PdfCanvas } from './PdfCanvas';
import { PdfSidebar } from './sidebar/PdfSidebar';
import { PdfSearchBar } from './PdfSearchBar';
import { PdfToolbar } from './PdfToolbar';
import { usePdfAnnotations } from './annotations/usePdfAnnotations';
import { usePdfFileOps } from './usePdfFileOps';
import { ActivePdfDocument } from './PdfContainer';
import { PdfOrganizeView } from './organize/PdfOrganizeView';
import { usePdfKeyboardShortcuts } from './usePdfKeyboardShortcuts';
import { usePdfPrint } from './usePdfPrint';
import { PdfPasswordPrompt, PdfErrorView } from './PdfPasswordPrompt';
import { PdfSearchHighlightState } from './pdfSearchHighlight';

interface PdfWorkspaceProps {
  document: ActivePdfDocument;
  onBackToHome: () => void;
  onOpenTool?: (toolId: string) => void;
  onDocumentUpdate?: (filePath: string | null, data: Uint8Array, fileName: string) => void;
}

export const PdfWorkspace: React.FC<PdfWorkspaceProps> = ({
  document,
  onBackToHome,
  onOpenTool,
  onDocumentUpdate,
}) => {
  const { doc, numPages, outline, defaultPageDimensions, isLoading, error, passwordPrompt, submitPassword, getPage } =
    usePdfDocument(document.data);

  const [scale, setScale] = useState<number>(1.15);
  const [rotation, setRotation] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scrollTarget, setScrollTarget] = useState<{ page: number; seq: number } | null>(null);
  const scrollSeqRef = useRef<number>(0);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchHighlight, setSearchHighlight] = useState<PdfSearchHighlightState | null>(null);
  const [isOrganizeMode, setIsOrganizeMode] = useState<boolean>(false);
  const [organizeData, setOrganizeData] = useState<Uint8Array | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(240);

  const ann = usePdfAnnotations();
  const { isPreparingPrint, handlePrint, triggerNativePrint } = usePdfPrint(numPages);

  // Passive page change (from user scrolling canvas)
  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  // Programmatic jump to page (re-triggers even when re-selecting the same page)
  const handleJumpToPage = useCallback((page: number) => {
    scrollSeqRef.current += 1;
    setCurrentPage(page);
    setScrollTarget({ page, seq: scrollSeqRef.current });
  }, []);

  const handleToggleSearch = useCallback(() => {
    setIsSearchOpen((prev) => !prev);
  }, []);

  const handleExitOrganize = useCallback(() => {
    setIsOrganizeMode(false);
    setOrganizeData(null);
  }, []);

  usePdfKeyboardShortcuts({
    currentPage,
    numPages,
    isOrganizeMode,
    onJumpToPage: handleJumpToPage,
    onToggleSearch: handleToggleSearch,
    onExitOrganize: handleExitOrganize,
  });

  const handleSearchFromSelection = useCallback((text: string) => {
    setSearchQuery(text);
    setIsSearchOpen(true);
  }, []);

  const handleZoomChange = useCallback((s: number | ((prev: number) => number)) => {
    setScale((prev) => {
      const next = typeof s === 'function' ? s(prev) : s;
      return Math.max(0.4, Math.min(3.0, next));
    });
  }, []);
  const handleRotate = useCallback(() => setRotation((prev) => (prev + 90) % 360), []);

  // Dedicated Auto-Save, Rename, Reveal & Export Operations
  const {
    filePath,
    title,
    setTitle,
    commitTitleRename,
    statusText,
    handleRevealFolder,
    handleExport,
    flushAutoSave,
  } = usePdfFileOps({
    initialFilePath: document.filePath,
    initialFileName: document.fileName,
    documentData: document.data,
    annotations: ann.annotations,
    rotation,
    exportDocumentWithAnnotations: ann.exportDocumentWithAnnotations,
  });

  const handleBackToHome = useCallback(async () => {
    await flushAutoSave();
    onBackToHome();
  }, [flushAutoSave, onBackToHome]);

  const handleOpenOrganize = useCallback(async () => {
    await flushAutoSave();
    const baked = await ann.exportDocumentWithAnnotations(document.data, rotation).catch(() => document.data);
    setOrganizeData(baked);
    setIsOrganizeMode(true);
  }, [flushAutoSave, ann, document.data, rotation]);

  useEffect(() => {
    const unsub = window.solsticeAPI?.onSaveAndCloseRequested?.(async () => {
      await flushAutoSave();
      window.solsticeAPI?.closeWindow?.(true);
    });
    const handleBeforeUnload = () => flushAutoSave();
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      unsub?.();
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [flushAutoSave]);

  const handleFitWidth = useCallback(() => {
    const containerWidth = window.innerWidth - sidebarWidth - 64;
    setScale(Math.max(0.5, Math.min(2.5, containerWidth / (defaultPageDimensions.width || 600))));
  }, [defaultPageDimensions.width, sidebarWidth]);

  if (passwordPrompt.required) {
    return (
      <PdfPasswordPrompt
        fileName={document.fileName}
        incorrect={passwordPrompt.incorrect}
        onSubmit={submitPassword}
        onBackToHome={onBackToHome}
      />
    );
  }

  if (error) {
    return <PdfErrorView error={error} onBackToHome={onBackToHome} />;
  }

  if (isOrganizeMode) {
    return (
      <div className="h-screen w-screen bg-surface-container-low dark:bg-surface flex flex-col font-sans overflow-hidden">
        <PdfHeader
          title={title}
          onTitleChange={setTitle}
          onTitleCommit={commitTitleRename}
          statusText="Organize Mode"
          filePath={filePath}
          onRevealFolder={handleRevealFolder}
          onPrint={handlePrint}
          onExport={handleExport}
          onBackToHome={() => {
            setIsOrganizeMode(false);
            setOrganizeData(null);
          }}
          backTitle="Return to Reader (Esc)"
        />
        <PdfOrganizeView
          initialFilePath={filePath}
          initialFileName={title.endsWith('.pdf') ? title : `${title}.pdf`}
          initialData={organizeData || document.data}
          saveAsCopy={false}
          onSuccess={(newFilePath, newData, newFileName) => {
            setIsOrganizeMode(false);
            setOrganizeData(null);
            onDocumentUpdate?.(newFilePath, newData, newFileName);
          }}
          onCancel={() => {
            setIsOrganizeMode(false);
            setOrganizeData(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-surface-container-low/70 dark:bg-surface flex flex-col font-sans overflow-hidden">
      <PdfHeader
        title={title}
        onTitleChange={setTitle}
        onTitleCommit={commitTitleRename}
        statusText={statusText}
        filePath={filePath}
        onRevealFolder={handleRevealFolder}
        onPrint={handlePrint}
        onExport={handleExport}
        onBackToHome={handleBackToHome}
        onOpenOrganize={handleOpenOrganize}
        onOpenTool={onOpenTool}
      />

      <div className="flex-1 relative flex overflow-hidden">
        {/* Left: Resizable Sidebar Drawer (Thumbnails Preview & Outline) */}
        <PdfSidebar
          width={sidebarWidth}
          onResize={setSidebarWidth}
          numPages={numPages}
          currentPage={currentPage}
          getPage={getPage}
          doc={doc}
          outline={outline}
          onJumpToPage={handleJumpToPage}
        />

        {/* Center / Canvas Column (fills remaining workspace) */}
        <div className="flex-1 flex flex-col overflow-hidden relative">
          <div className="relative z-40 shrink-0">
            <PdfToolbar
              scale={scale}
              onZoomChange={handleZoomChange}
              onFitWidth={handleFitWidth}
              onRotate={handleRotate}
              isSearchOpen={isSearchOpen}
              onToggleSearch={() => setIsSearchOpen((prev) => !prev)}
              activeTool={ann.activeTool}
              onSelectTool={ann.setActiveTool}
              highlightColor={ann.highlightColor}
              onSelectHighlightColor={ann.setHighlightColor}
              penColor={ann.penColor}
              onSelectPenColor={ann.setPenColor}
              penWidth={ann.penWidth}
              onSelectPenWidth={ann.setPenWidth}
              onUndo={ann.undo}
              canUndo={ann.canUndo}
              onRedo={ann.redo}
              canRedo={ann.canRedo}
              currentPage={currentPage}
              numPages={numPages}
              onPageChange={handleJumpToPage}
            />
          </div>

          <div className="flex-1 relative flex overflow-hidden z-0">
            <PdfSearchBar
              isOpen={isSearchOpen}
              onClose={() => {
                setIsSearchOpen(false);
                setSearchQuery('');
              }}
              doc={doc}
              onJumpToPage={handleJumpToPage}
              onSearchStateChange={setSearchHighlight}
              initialQuery={searchQuery}
            />

            {isLoading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-on-surface-variant font-medium">
                <span className="animate-pulse">Rendering PDF document...</span>
              </div>
            ) : (
              <PdfCanvas
                numPages={numPages}
                getPage={getPage}
                scale={scale}
                rotation={rotation}
                currentPage={currentPage}
                onPageChange={handlePageChange}
                defaultDims={defaultPageDimensions}
                scrollTarget={scrollTarget}
                forceRenderAll={isPreparingPrint}
                onAllPagesRendered={triggerNativePrint}
                searchHighlight={searchHighlight}
                annotations={ann.annotations}
                activeTool={ann.activeTool}
                highlightColor={ann.highlightColor}
                penColor={ann.penColor}
                penWidth={ann.penWidth}
                onAddAnnotation={ann.addAnnotation}
                onDeleteAnnotation={ann.deleteAnnotation}
                onSearchText={handleSearchFromSelection}
                onZoomChange={handleZoomChange}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
