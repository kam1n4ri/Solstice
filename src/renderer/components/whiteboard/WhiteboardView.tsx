import React, { useRef, useCallback, useEffect } from 'react';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import { WhiteboardHeader } from './WhiteboardHeader';
import { WhiteboardCanvas } from './WhiteboardCanvas';
import { useWhiteboardFileOps } from './useWhiteboardFileOps';
import { WhiteboardInitialData, DEFAULT_WHITEBOARD_TITLE } from './WhiteboardConstants';

interface WhiteboardViewProps {
  initialBoard?: WhiteboardInitialData | null;
  onBackToHome?: () => void;
}

export const WhiteboardView: React.FC<WhiteboardViewProps> = ({
  initialBoard,
  onBackToHome,
}) => {
  const excalidrawApiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const latestSceneRef = useRef<{ elements?: readonly any[]; appState?: any; files?: any } | null>(null);

  const {
    title,
    setTitle,
    currentFilePath,
    statusText,
    isDirty,
    scheduleAutoSave,
    flushAutoSave,
    handleSaveAs,
    handleExport,
  } = useWhiteboardFileOps({
    excalidrawApiRef,
    latestSceneRef,
    initialTitle: initialBoard?.title || DEFAULT_WHITEBOARD_TITLE,
    initialFilePath: initialBoard?.filePath || null,
    boardId: initialBoard?.boardId,
  });

  const handleApiReady = useCallback((api: ExcalidrawImperativeAPI) => {
    excalidrawApiRef.current = api;
  }, []);

  const handleCanvasChange = useCallback(
    (elements: readonly any[], appState: any, files: any) => {
      latestSceneRef.current = { elements, appState, files };
      scheduleAutoSave();
    },
    [scheduleAutoSave]
  );

  const handleBackToHome = useCallback(async () => {
    if (isDirty) {
      await flushAutoSave(true);
    }
    onBackToHome?.();
  }, [isDirty, flushAutoSave, onBackToHome]);

  // Synchronize dirty state to Main process
  useEffect(() => {
    window.solsticeAPI?.whiteboardSetDirty?.(isDirty);
  }, [isDirty]);

  useEffect(() => {
    return () => {
      window.solsticeAPI?.whiteboardSetDirty?.(false);
    };
  }, []);

  return (
    <div className="flex-1 flex flex-col h-screen w-screen overflow-hidden bg-[#f6f8fb] dark:bg-[#141416] text-on-surface select-none font-sans">
      <WhiteboardHeader
        title={title}
        onTitleChange={(newTitle) => {
          setTitle(newTitle);
          scheduleAutoSave();
        }}
        statusText={statusText}
        currentFilePath={currentFilePath}
        onSaveAs={handleSaveAs}
        onExport={handleExport}
        onBackToHome={handleBackToHome}
      />

      <WhiteboardCanvas
        title={title}
        initialSnapshot={initialBoard?.content}
        initialParsedData={initialBoard?.initialData}
        templateId={initialBoard?.templateId}
        onApiReady={handleApiReady}
        onChange={handleCanvasChange}
      />
    </div>
  );
};
