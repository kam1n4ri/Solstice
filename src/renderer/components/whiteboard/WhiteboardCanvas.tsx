import React, { useCallback, useRef, useMemo, useEffect } from 'react';
import {
  Excalidraw,
  MainMenu,
  WelcomeScreen,
  getSceneVersion,
  THEME,
} from '@excalidraw/excalidraw';
import type {
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
  AppState,
  BinaryFiles,
} from '@excalidraw/excalidraw/types';
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import '@excalidraw/excalidraw/index.css';
import './whiteboard.css';
import './whiteboardLibrary.css';
import './whiteboardDark.css';
import { getWhiteboardTemplateElements } from './WhiteboardTemplatesData';
import { useWhiteboardRebrand } from './useWhiteboardRebrand';
import { parseWhiteboardSnapshot } from './whiteboardSnapshotParser';
import { useIsDarkMode } from '@/lib/themeService';

interface WhiteboardCanvasProps {
  title?: string;
  initialSnapshot?: string | null;
  initialParsedData?: ExcalidrawInitialDataState | null;
  templateId?: string;
  onApiReady: (api: ExcalidrawImperativeAPI) => void;
  onChange: (
    elements: readonly OrderedExcalidrawElement[],
    appState: AppState,
    files: BinaryFiles
  ) => void;
}

export const WhiteboardCanvas: React.FC<WhiteboardCanvasProps> = React.memo(({
  title,
  initialSnapshot,
  initialParsedData,
  templateId,
  onApiReady,
  onChange,
}) => {
  useWhiteboardRebrand();
  const isDark = useIsDarkMode();
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Memoize initial restored data state for synchronous Excalidraw initialization
  const initialData = useMemo<ExcalidrawInitialDataState | null>(() => {
    const baseTheme = isDark ? THEME.DARK : THEME.LIGHT;

    if (initialParsedData) {
      return {
        ...initialParsedData,
        appState: {
          ...initialParsedData.appState,
          theme: baseTheme,
        },
      };
    }

    if (initialSnapshot) {
      const parsed = parseWhiteboardSnapshot(initialSnapshot);
      if (parsed) {
        return {
          ...parsed,
          appState: {
            ...parsed.appState,
            theme: baseTheme,
          },
        };
      }
      return null;
    }

    if (templateId) {
      try {
        const templateElements = getWhiteboardTemplateElements(templateId);
        if (templateElements.length > 0) {
          return {
            elements: templateElements,
            appState: {
              theme: baseTheme,
              gridSize: 20,
            },
            scrollToContent: true,
          };
        }
      } catch (err) {
        console.error('Failed to apply starter template shapes:', err);
      }
    }
    return null;
  }, [initialParsedData, initialSnapshot, templateId]);

  const baselineVersion = useMemo(() => {
    if (initialData?.elements && initialData.elements.length > 0) {
      return getSceneVersion(initialData.elements);
    }
    return 0;
  }, [initialData]);

  const lastSceneVersionRef = useRef<number>(baselineVersion);
  useEffect(() => {
    lastSceneVersionRef.current = baselineVersion;
  }, [baselineVersion]);

  const handleApi = useCallback(
    (api: ExcalidrawImperativeAPI) => {
      apiRef.current = api;
      onApiReady(api);

      if (initialData?.files) {
        api.addFiles(Object.values(initialData.files));
      }
    },
    [onApiReady, initialData]
  );

  const handleChange = useCallback(
    (
      elements: readonly OrderedExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles
    ) => {
      const version = getSceneVersion(elements);
      if (version !== lastSceneVersionRef.current) {
        lastSceneVersionRef.current = version;
        onChangeRef.current?.(elements, appState, files);
      }
    },
    []
  );

  return (
    <div className="flex-1 w-full h-full min-h-0 relative overflow-hidden select-none bg-[#f6f8fb] dark:bg-[#1b1b1e] solstice-whiteboard-canvas">
      <Excalidraw
        excalidrawAPI={handleApi}
        initialData={initialData}
        onChange={handleChange}
        theme={isDark ? THEME.DARK : THEME.LIGHT}
        gridModeEnabled={true}
        aiEnabled={false}
        name={title}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: true,
            clearCanvas: true,
            export: false,
            loadScene: false,
            saveToActiveFile: false,
            toggleTheme: false,
            saveAsImage: false,
          },
        }}
      >
        <MainMenu>
          <MainMenu.DefaultItems.ClearCanvas />
          <MainMenu.DefaultItems.SearchMenu />
          <MainMenu.DefaultItems.Help />
          <MainMenu.DefaultItems.ChangeCanvasBackground />
        </MainMenu>

        <WelcomeScreen>
          <WelcomeScreen.Center>
            <WelcomeScreen.Center.Logo>
              <div className="flex items-baseline justify-center gap-1.5 whitespace-nowrap select-none">
                <span className="text-3xl font-bold tracking-tight text-on-surface">
                  Solstice
                </span>
                <span className="font-caveat text-4xl font-bold text-[#b87d2e] dark:text-[#e6b96c] lowercase leading-none">
                  whiteboard
                </span>
              </div>
            </WelcomeScreen.Center.Logo>
            <WelcomeScreen.Center.Heading>
              <span className="text-sm font-medium text-on-surface-variant">
                Pick a tool above or click anywhere to start drawing.
              </span>
            </WelcomeScreen.Center.Heading>
          </WelcomeScreen.Center>
          <WelcomeScreen.Hints.ToolbarHint />
          <WelcomeScreen.Hints.MenuHint />
          <WelcomeScreen.Hints.HelpHint />
        </WelcomeScreen>
      </Excalidraw>
    </div>
  );
});

WhiteboardCanvas.displayName = 'WhiteboardCanvas';
