import { useState, useEffect, useCallback, useRef } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { DeskSheet, buildDeskSheets, WhiteboardTemplateMeta } from './WhiteboardDeskData';
import {
  fetchMergedRecentWhiteboards,
  formatWhiteboardDate,
  removeRecentWhiteboardAsync,
} from './WhiteboardRecentStorage';
import { parseWhiteboardSnapshot } from '../whiteboardSnapshotParser';
import type { WhiteboardInitialData } from '../WhiteboardConstants';
import type { WhiteboardHomeTab } from './WhiteboardHomeHeader';

interface UseWhiteboardHomeOptions {
  onOpenBoard: (payload: WhiteboardInitialData) => void;
  initialErrorMessage?: string | null;
  disableFileDrop?: boolean;
}

export function useWhiteboardHome({
  onOpenBoard,
  initialErrorMessage,
  disableFileDrop = false,
}: UseWhiteboardHomeOptions) {
  const [activeTab, setActiveTab] = useState<WhiteboardHomeTab>('boards');
  const [searchQuery, setSearchQuery] = useState('');
  const [recentSheets, setRecentSheets] = useState<DeskSheet[]>([]);
  const [errorToast, setErrorToast] = useState<string | null>(initialErrorMessage || null);
  const [pendingDeleteSheet, setPendingDeleteSheet] = useState<DeskSheet | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialErrorMessage) {
      setErrorToast(initialErrorMessage);
    }
  }, [initialErrorMessage]);

  const loadRecents = useCallback(async () => {
    setIsLoading(true);
    try {
      const items = await fetchMergedRecentWhiteboards();
      setRecentSheets(
        buildDeskSheets(
          items.map((item) => ({
            id: item.id,
            title: item.title,
            filePath: item.filePath,
            relativeTime: formatWhiteboardDate(item.lastModified),
          }))
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecents();
  }, [loadRecents]);

  const showError = useCallback((msg: string) => {
    setErrorToast(msg);
    setTimeout(() => {
      setErrorToast((prev) => (prev === msg ? null : prev));
    }, 4500);
  }, []);

  const handleOpenExternalPath = useCallback(
    async (filePath: string) => {
      try {
        const res = await window.solsticeAPI?.whiteboardOpenFile?.(filePath);
        if (!res || !res.success || !res.content) {
          showError(res?.error || 'Could not read whiteboard file.');
          return;
        }
        const initialData = parseWhiteboardSnapshot(res.content);
        if (!initialData) {
          showError('Could not read file — invalid whiteboard format.');
          return;
        }
        onOpenBoard({
          boardId: res.filePath || filePath,
          filePath: res.filePath || filePath,
          title: res.title || 'Untitled whiteboard',
          content: res.content,
          initialData,
        });
      } catch (err: any) {
        showError(err?.message || 'Failed to load whiteboard.');
      }
    },
    [onOpenBoard, showError]
  );

  useEffect(() => {
    if (disableFileDrop) return;
    let unlisten: (() => void) | undefined;
    try {
      getCurrentWindow()
        .onDragDropEvent((event) => {
          if (event.payload.type === 'drop' && event.payload.paths?.length > 0) {
            const path = event.payload.paths[0];
            if (path) {
              handleOpenExternalPath(path);
            }
          }
        })
        .then((fn) => {
          unlisten = fn;
        })
        .catch(() => {});
    } catch {}
    return () => {
      if (unlisten) unlisten();
    };
  }, [handleOpenExternalPath, disableFileDrop]);

  const handleCreateBlank = useCallback(() => {
    onOpenBoard({ title: 'Untitled whiteboard' });
  }, [onOpenBoard]);

  const handleSelectTemplate = useCallback(
    (template: WhiteboardTemplateMeta) => {
      onOpenBoard({
        title: template.title,
        templateId: template.id,
      });
    },
    [onOpenBoard]
  );

  const handleBrowseNative = useCallback(async () => {
    if (window.solsticeAPI?.whiteboardOpenFile) {
      const res = await window.solsticeAPI.whiteboardOpenFile();
      if (!res || res.canceled) return;
      if (!res.success || !res.content) {
        showError(res?.error || 'Could not read whiteboard file.');
        return;
      }
      const initialData = parseWhiteboardSnapshot(res.content);
      if (!initialData) {
        showError('Could not read file — invalid whiteboard format.');
        return;
      }
      onOpenBoard({
        boardId: res.filePath || undefined,
        filePath: res.filePath || null,
        title: res.title || 'Untitled whiteboard',
        content: res.content,
        initialData,
      });
    } else {
      fileInputRef.current?.click();
    }
  }, [onOpenBoard, showError]);

  const handleOpenFromFile = useCallback(
    async (file?: File) => {
      if (!file) {
        fileInputRef.current?.click();
        return;
      }
      try {
        const text = await file.text();
        const initialData = parseWhiteboardSnapshot(text);
        if (!initialData) {
          showError('Could not read file — invalid whiteboard format.');
          return;
        }
        const cleanTitle = file.name.replace(/\.(excalidraw|tldr|json|solstice)$/i, '');
        onOpenBoard({
          title: cleanTitle || 'Imported Board',
          content: text,
          initialData,
        });
      } catch (err: any) {
        showError(err?.message || 'Failed to read file.');
      }
    },
    [onOpenBoard, showError]
  );

  const handleOpenSheet = useCallback(
    async (sheet: DeskSheet) => {
      if (sheet.filePath) {
        await handleOpenExternalPath(sheet.filePath);
      } else {
        onOpenBoard({
          boardId: sheet.id,
          title: sheet.title,
          templateId: sheet.templateId,
        });
      }
    },
    [handleOpenExternalPath, onOpenBoard]
  );

  const handleConfirmRemoveFromRecents = useCallback(async (sheet: DeskSheet) => {
    setPendingDeleteSheet(null);
    await removeRecentWhiteboardAsync(sheet.id, sheet.filePath, false);
    setRecentSheets((prev) => prev.filter((s) => s.id !== sheet.id));
  }, []);

  const handleConfirmDeleteFromDisk = useCallback(async (sheet: DeskSheet) => {
    setPendingDeleteSheet(null);
    await removeRecentWhiteboardAsync(sheet.id, sheet.filePath, true);
    setRecentSheets((prev) => prev.filter((s) => s.id !== sheet.id));
  }, []);

  return {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    recentSheets,
    errorToast,
    setErrorToast,
    pendingDeleteSheet,
    setPendingDeleteSheet,
    isLoading,
    fileInputRef,
    handleCreateBlank,
    handleSelectTemplate,
    handleBrowseNative,
    handleOpenFromFile,
    handleOpenSheet,
    handleConfirmRemoveFromRecents,
    handleConfirmDeleteFromDisk,
  };
}
