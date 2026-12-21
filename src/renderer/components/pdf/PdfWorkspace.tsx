import React, { useState, useCallback, useEffect, useRef } from 'react';
import { usePdfDocument } from './usePdfDocument';
import { PdfHeader } from './PdfHeader';
import { PdfCanvas } from './PdfCanvas';
import { PdfSidebar } from './sidebar/PdfSidebar';
import { PdfSidebarTogglePill } from './sidebar/PdfSidebarTogglePill';
import { PdfSearchBar } from './PdfSearchBar';
import { PdfToolbar } from './PdfToolbar';
import { usePdfAnnotations } from './annotations/usePdfAnnotations';
import { usePdfFileOps } from './usePdfFileOps';
import { ActivePdfDocument } from './PdfContainer';
import { PdfOrganizeView } from './organize/PdfOrganizeView';
import { usePdfKeyboardShortcuts } from './usePdfKeyboardShortcuts';
import { PdfPasswordPrompt, PdfErrorView } from './PdfPasswordPrompt';
import { PdfSearchHighlightState } from './pdfSearchHighlight';
import { clearPdfEditorState } from '@/lib/pdf/pdfEditorStateIpc';
import { PdfAnnotation } from './annotations/PdfAnnotationTypes';
import { usePdfFormFields } from './forms/usePdfFormFields';
import { PdfFormBanner } from './forms/PdfFormBanner';
import { convertPdfToDocs, openConvertedDocInDocs } from '@/lib/pdf/pdfToDocsService';

interface PdfWorkspaceProps {
  document: ActivePdfDocument;
  onBackToHome: () => void;
  onOpenTool?: (toolId: string) => void;
  onDocumentUpdate?: (filePath: string | null, data: Uint8Array, fileName: string) => void;
  isToolModalOpen?: boolean;
}

export const PdfWorkspace: React.FC<PdfWorkspaceProps> = ({
  document,
  onBackToHome,
  onOpenTool,
  onDocumentUpdate,
  isToolModalOpen = false,
}) => {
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
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isOpeningInDocs, setIsOpeningInDocs] = useState<boolean>(false);

  const ann = usePdfAnnotations(isToolModalOpen || isOrganizeMode);
  const hydrateAnnotations = ann.hydrateAnnotations;

  const handleHydrateEditor = useCallback(
    (restoredAnnotations: PdfAnnotation[], restoredRotation: number) => {
      hydrateAnnotations(restoredAnnotations);
      setRotation(restoredRotation);
    },
    [hydrateAnnotations]
  );

  // Passive page change (from user scrolling canvas)
  const handlePageChange = useCallback((page: number) => setCurrentPage(page), []);

  // Programmatic jump to page (re-triggers even when re-selecting the same page)
  const handleJumpToPage = useCallback((page: number) => {
    scrollSeqRef.current += 1;
    setCurrentPage(page);
    setScrollTarget({ page, seq: scrollSeqRef.current });
  }, []);

  const handleToggleSearch = useCallback(() => setIsSearchOpen((prev) => !prev), []);
  const handleExitOrganize = useCallback(() => {
    setIsOrganizeMode(false);
    setOrganizeData(null);
  }, []);

  const handleSearchFromSelection = useCallback((text: string) => {
    setSearchQuery(text);
    setIsSearchOpen(true);
  }, []);

  const handleZoomChange = useCallback((s: number | ((prev: number) => number)) => {
    setScale((prev) => Math.max(0.4, Math.min(3.0, typeof s === 'function' ? s(prev) : s)));
  }, []);
  const handleRotate = useCallback(() => setRotation((prev) => (prev + 90) % 360), []);

  // Dedicated Auto-Save, Sidecar Recovery, Rename, Reveal & Export Operations
  const {
    filePath,
    title,
    cleanBaseData,
    setTitle,
    commitTitleRename,
    statusText,
    handleRevealFolder,
    handleExport,
    flushAutoSave,
    saveNow,
  } = usePdfFileOps({
    initialFilePath: document.filePath,
    initialFileName: document.fileName,
    documentData: document.data,
    annotations: ann.annotations,
    rotation,
    exportDocumentWithAnnotations: ann.exportDocumentWithAnnotations,
    onHydrate: handleHydrateEditor,
  });

  const { doc, numPages, outline, defaultPageDimensions, isLoading, error, passwordPrompt, submitPassword, getPage } =
    usePdfDocument(cleanBaseData);

  // Jump automatically to a cited page (e.g. opened from Solstice AI) once pages are ready
  useEffect(() => {
    if (!document.initialPage || numPages <= 0) return;
    const clamped = Math.max(1, Math.min(numPages, document.initialPage));
    const timer = window.setTimeout(() => handleJumpToPage(clamped), 120);
    return () => window.clearTimeout(timer);
  }, [document.initialPage, document.pageJumpSeq, numPages, handleJumpToPage]);

  const forms = usePdfFormFields({
    pdfBytes: cleanBaseData || document.data,
    filePath,
    title,
    prepareFlattenBytes: useCallback(
      async (base: Uint8Array) =>
        ann.annotations.length > 0 || rotation !== 0
          ? await ann.exportDocumentWithAnnotations(base, rotation)
          : base,
      [ann, rotation]
    ),
    onDocumentUpdated: onDocumentUpdate,
  });

  usePdfKeyboardShortcuts({
    currentPage,
    numPages,
    isOrganizeMode,
    isSearchOpen,
    disabled: isToolModalOpen,
    onJumpToPage: handleJumpToPage,
    onToggleSearch: handleToggleSearch,
    onCloseSearch: () => {
      setIsSearchOpen(false);
      setSearchQuery('');
    },
    onExitOrganize: handleExitOrganize,
    onSaveNow: saveNow,
  });

  const handleBackToHome = useCallback(async () => {
    await flushAutoSave();
    onBackToHome();
  }, [flushAutoSave, onBackToHome]);

  const handleOpenOrganize = useCallback(async () => {
    await flushAutoSave();
    const baked = await ann.exportDocumentWithAnnotations(cleanBaseData || document.data, rotation).catch(() => document.data);
    setOrganizeData(baked);
    setIsOrganizeMode(true);
  }, [flushAutoSave, ann, cleanBaseData, document.data, rotation]);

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
    const activeSidebarW = isSidebarOpen ? sidebarWidth : 0;
    const containerWidth = window.innerWidth - activeSidebarW - 64;
    setScale(Math.max(0.5, Math.min(2.5, containerWidth / (defaultPageDimensions.width || 600))));
  }, [defaultPageDimensions.width, sidebarWidth, isSidebarOpen]);

  const handleOpenInDocs = useCallback(async () => {
    if (isOpeningInDocs) return;
    setIsOpeningInDocs(true);
    try {
      const baseBytes = cleanBaseData || document.data;
      const latestBytes =
        ann.annotations.length > 0 || rotation !== 0
          ? await ann.exportDocumentWithAnnotations(baseBytes, rotation)
          : baseBytes;
      const res = await convertPdfToDocs(latestBytes, title || document.fileName);
      if (res.success && res.filePath) {
        await openConvertedDocInDocs(res.filePath);
      }
    } catch (err) {
      console.error('Failed to open PDF in Docs:', err);
    } finally {
      setIsOpeningInDocs(false);
    }
  }, [isOpeningInDocs, cleanBaseData, document.data, document.fileName, ann, rotation, title]);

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
  if (error) return <PdfErrorView error={error} onBackToHome={onBackToHome} />;

  if (isOrganizeMode) {
    return (
      <div className="h-screen w-screen bg-surface-container-low dark:bg-[#141416] flex flex-col font-sans overflow-hidden">
        <PdfHeader
          title={title}
          onTitleChange={setTitle}
          onTitleCommit={commitTitleRename}
          statusText="Organize Mode"
          filePath={filePath}
          onRevealFolder={handleRevealFolder}
          onExport={handleExport}
          onBackToHome={handleExitOrganize}
          backTitle="Return to Reader (Esc)"
        />
        <PdfOrganizeView
          initialFilePath={filePath}
          initialFileName={title.endsWith('.pdf') ? title : `${title}.pdf`}
          initialData={organizeData || document.data}
          saveAsCopy={false}
          onSuccess={async (newFilePath, newData, newFileName) => {
            await clearPdfEditorState(newFilePath);
            handleExitOrganize();
            onDocumentUpdate?.(newFilePath, newData, newFileName);
          }}
          onCancel={handleExitOrganize}
        />
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans overflow-hidden">
      <PdfHeader
        title={title} onTitleChange={setTitle} onTitleCommit={commitTitleRename}
        statusText={statusText} filePath={filePath}
        onRevealFolder={handleRevealFolder} onExport={handleExport}
        onBackToHome={handleBackToHome} onOpenOrganize={handleOpenOrganize} onOpenTool={onOpenTool}
        onOpenInDocs={handleOpenInDocs} isOpeningInDocs={isOpeningInDocs}
      />

      <div className="flex-1 relative flex overflow-hidden">
        <PdfSidebar
          isOpen={isSidebarOpen} width={sidebarWidth} onResize={setSidebarWidth}
          onCollapse={() => setIsSidebarOpen(false)} numPages={numPages} currentPage={currentPage}
          getPage={getPage} doc={doc} outline={outline} onJumpToPage={handleJumpToPage}
        />

        <div className="flex-1 flex flex-col overflow-hidden relative">
          <PdfSidebarTogglePill visible={!isSidebarOpen} onOpen={() => setIsSidebarOpen(true)} />

          <PdfToolbar
            scale={scale} onZoomChange={handleZoomChange} onFitWidth={handleFitWidth} onRotate={handleRotate}
            isSearchOpen={isSearchOpen} onToggleSearch={() => setIsSearchOpen((prev) => !prev)}
            activeTool={ann.activeTool} onSelectTool={ann.setActiveTool}
            highlightColor={ann.highlightColor} onSelectHighlightColor={ann.setHighlightColor}
            penColor={ann.penColor} onSelectPenColor={ann.setPenColor}
            penWidth={ann.penWidth} onSelectPenWidth={ann.setPenWidth}
            textColor={ann.textColor} onSelectTextColor={ann.setTextColor}
            textSize={ann.textSize} onSelectTextSize={ann.setTextSize}
            onUndo={ann.undo} canUndo={ann.canUndo} onRedo={ann.redo} canRedo={ann.canRedo}
            currentPage={currentPage} numPages={numPages} onPageChange={handleJumpToPage}
          />

          <PdfFormBanner
            fieldCount={forms.fields.length}
            isDirty={forms.isDirty}
            isSaving={forms.isSaving}
            saveMsg={forms.saveMsg}
            onSaveForm={(flatten) => void forms.saveForm(flatten)}
          />

          <div className="flex-1 relative flex overflow-hidden z-0">
            <PdfSearchBar
              isOpen={isSearchOpen}
              onClose={() => { setIsSearchOpen(false); setSearchQuery(''); }}
              doc={doc} onJumpToPage={handleJumpToPage}
              onSearchStateChange={setSearchHighlight} initialQuery={searchQuery}
            />

            {isLoading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400 font-medium">
                <span className="animate-pulse">Rendering PDF document...</span>
              </div>
            ) : (
              <PdfCanvas
                numPages={numPages} getPage={getPage} scale={scale} rotation={rotation}
                currentPage={currentPage} onPageChange={handlePageChange} defaultDims={defaultPageDimensions}
                scrollTarget={scrollTarget} searchHighlight={searchHighlight} annotations={ann.annotations}
                activeTool={ann.activeTool} highlightColor={ann.highlightColor}
                penColor={ann.penColor} penWidth={ann.penWidth}
                textColor={ann.textColor} textSize={ann.textSize}
                onAddAnnotation={ann.addAnnotation} onUpdateAnnotation={ann.updateAnnotation}
                onDeleteAnnotation={ann.deleteAnnotation} onSearchText={handleSearchFromSelection}
                onZoomChange={handleZoomChange}
                pdfBytes={cleanBaseData || document.data}
                formFields={forms.fields}
                onUpdateFormField={forms.updateField}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
