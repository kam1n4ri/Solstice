import { useState, useEffect, useCallback, useRef } from 'react';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import {
  RecentWhiteboardItem,
  fetchMergedRecentWhiteboards,
  removeRecentWhiteboardAsync,
  saveRecentWhiteboard,
  toggleStarredWhiteboard,
} from './WhiteboardRecentStorage';
import { WhiteboardTemplateItem, WHITEBOARD_TEMPLATES } from './WhiteboardTemplatesCatalog';
import { WhiteboardHomeTab } from './WhiteboardHomeSidebar';
import { parseWhiteboardSnapshot } from '../whiteboardSnapshotParser';
import type { WhiteboardInitialData } from '../WhiteboardConstants';

interface UseWhiteboardHomeOptions {
  onOpenBoard: (payload: WhiteboardInitialData) => void;
  initialErrorMessage?: string | null;
  disableFileDrop?: boolean;
}

const DROP_ALLOWED_EXTS = new Set(['excalidraw', 'tldr', 'solstice', 'json']);

export function useWhiteboardHome({
  onOpenBoard,
  initialErrorMessage,
  disableFileDrop = false,
}: UseWhiteboardHomeOptions) {
  const [activeTab, setActiveTab] = useState<WhiteboardHomeTab>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [boards, setBoards] = useState<RecentWhiteboardItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPreparing, setIsPreparing] = useState(false);
  const [preparingId, setPreparingId] = useState<string | null>(null);
  const [isNativeDragOver, setIsNativeDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialErrorMessage || null);
  const [deletingBoard, setDeletingBoard] = useState<RecentWhiteboardItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialErrorMessage) {
      setErrorMessage(initialErrorMessage);
    }
  }, [initialErrorMessage]);

  useEffect(() => {
    if (!errorMessage) return;
    const timer = setTimeout(() => setErrorMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [errorMessage]);

  const loadBoards = useCallback(async () => {
    try {
      const items = await fetchMergedRecentWhiteboards();
      setBoards(items);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
    window.addEventListener('focus', loadBoards);
    return () => window.removeEventListener('focus', loadBoards);
  }, [loadBoards]);

  const openFromNativePath = useCallback(
    async (nativePath: string, itemId = 'drop') => {
      if (isPreparing || !window.solsticeAPI?.whiteboardOpenFile) return;
      const ext = nativePath.split('.').pop()?.toLowerCase() || '';
      if (!DROP_ALLOWED_EXTS.has(ext)) {
        setErrorMessage('Please drop an Excalidraw (.excalidraw), tldraw (.tldr), or JSON board file.');
        return;
      }

      setIsPreparing(true);
      setPreparingId(itemId);
      try {
        const res = await window.solsticeAPI.whiteboardOpenFile(nativePath);
        if (!res || !res.success || res.content === undefined) {
          setErrorMessage(res?.error || 'Could not read whiteboard file.');
          return;
        }
        const initialData = parseWhiteboardSnapshot(res.content);
        if (!initialData) {
          setErrorMessage('Could not read file — invalid whiteboard format.');
          return;
        }
        const title = res.title || 'Untitled whiteboard';
        const resolvedPath = res.filePath || nativePath;
        saveRecentWhiteboard({
          id: resolvedPath,
          title,
          filePath: resolvedPath,
          lastModified: Date.now(),
        });
        loadBoards();

        onOpenBoard({
          boardId: resolvedPath,
          filePath: resolvedPath,
          title,
          content: res.content,
          initialData,
        });
      } catch (err) {
        setErrorMessage(
          `Failed to load whiteboard: ${err instanceof Error ? err.message : String(err)}`
        );
      } finally {
        setIsPreparing(false);
        setPreparingId(null);
      }
    },
    [isPreparing, loadBoards, onOpenBoard]
  );

  useTauriFileDrop({
    enabled: !disableFileDrop && activeTab === 'home',
    onDragChange: setIsNativeDragOver,
    onDropPaths: (paths) => {
      const supported = paths.find((p) => {
        const ext = p.split('.').pop()?.toLowerCase() || '';
        return DROP_ALLOWED_EXTS.has(ext);
      });
      if (supported) {
        void openFromNativePath(supported, 'drop');
      } else if (paths.length > 0) {
        setErrorMessage('Please drop an Excalidraw (.excalidraw), tldraw (.tldr), or JSON board file.');
      }
    },
  });

  const handleSelectTemplate = useCallback(
    (template: WhiteboardTemplateItem) => {
      if (isPreparing) return;
      onOpenBoard({
        title: template.title,
        templateId: template.templateId,
        boardId: `template-${template.id}-${Date.now()}`,
      });
    },
    [isPreparing, onOpenBoard]
  );

  const handleOpenFilePicker = useCallback(async () => {
    if (isPreparing) return;
    if (window.solsticeAPI?.whiteboardOpenFile) {
      setIsPreparing(true);
      setPreparingId('picker');
      try {
        const res = await window.solsticeAPI.whiteboardOpenFile();
        if (!res || res.canceled) return;
        if (!res.success || res.content === undefined) {
          setErrorMessage(res?.error || 'Could not read whiteboard file.');
          return;
        }
        const initialData = parseWhiteboardSnapshot(res.content);
        if (!initialData) {
          setErrorMessage('Could not read file — invalid whiteboard format.');
          return;
        }
        const title = res.title || 'Untitled whiteboard';
        if (res.filePath) {
          saveRecentWhiteboard({
            id: res.filePath,
            title,
            filePath: res.filePath,
            lastModified: Date.now(),
          });
          loadBoards();
        }
        onOpenBoard({
          boardId: res.filePath || undefined,
          filePath: res.filePath || null,
          title,
          content: res.content,
          initialData,
        });
      } catch (err) {
        setErrorMessage(
          `Failed to open whiteboard: ${err instanceof Error ? err.message : String(err)}`
        );
      } finally {
        setIsPreparing(false);
        setPreparingId(null);
      }
    } else {
      fileInputRef.current?.click();
    }
  }, [isPreparing, loadBoards, onOpenBoard]);

  const handleDropFiles = useCallback(
    async (files: FileList) => {
      if (isPreparing || !files.length) return;
      const file = files[0];
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!DROP_ALLOWED_EXTS.has(ext)) {
        setErrorMessage('Please drop an Excalidraw (.excalidraw), tldraw (.tldr), or JSON board file.');
        return;
      }

      const nativePath = (file as File & { path?: string }).path;
      if (nativePath && window.solsticeAPI?.whiteboardOpenFile) {
        await openFromNativePath(nativePath, 'drop');
        return;
      }

      setIsPreparing(true);
      setPreparingId('drop');
      try {
        const text = await file.text();
        const initialData = parseWhiteboardSnapshot(text);
        if (!initialData) {
          setErrorMessage('Could not read file — invalid whiteboard format.');
          return;
        }
        const cleanTitle = file.name.replace(/\.(excalidraw|tldr|json|solstice)$/i, '');
        onOpenBoard({
          title: cleanTitle || 'Imported Board',
          content: text,
          initialData,
        });
      } catch (err) {
        setErrorMessage(
          `Failed to read "${file.name}": ${err instanceof Error ? err.message : String(err)}`
        );
      } finally {
        setIsPreparing(false);
        setPreparingId(null);
      }
    },
    [isPreparing, onOpenBoard, openFromNativePath]
  );

  const handleOpenRecent = useCallback(
    async (board: RecentWhiteboardItem) => {
      if (isPreparing) return;
      if (board.filePath && window.solsticeAPI?.whiteboardOpenFile) {
        await openFromNativePath(board.filePath, board.id);
      } else {
        onOpenBoard({
          boardId: board.id,
          title: board.title,
        });
      }
    },
    [isPreparing, onOpenBoard, openFromNativePath]
  );

  const handleToggleStar = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = toggleStarredWhiteboard(id);
    setBoards(updated);
  }, []);

  const handleRevealFolder = useCallback((filePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    window.solsticeAPI?.revealInFolder?.(filePath);
  }, []);

  const handlePromptRemove = useCallback((board: RecentWhiteboardItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingBoard(board);
  }, []);

  const handleConfirmRemoveFromRecents = useCallback(async (board: RecentWhiteboardItem) => {
    setDeletingBoard(null);
    await removeRecentWhiteboardAsync(board.id, board.filePath, false);
    setBoards((prev) => prev.filter((item) => item.id !== board.id));
  }, []);

  const handleConfirmDeleteFromDisk = useCallback(async (board: RecentWhiteboardItem) => {
    setDeletingBoard(null);
    await removeRecentWhiteboardAsync(board.id, board.filePath, true);
    setBoards((prev) => prev.filter((item) => item.id !== board.id));
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrl = e.ctrlKey || e.metaKey;
      if (isCtrl && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleSelectTemplate(WHITEBOARD_TEMPLATES[0]);
      } else if (isCtrl && !e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void handleOpenFilePicker();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleOpenFilePicker, handleSelectTemplate]);

  return {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    boards,
    isLoading,
    isPreparing,
    preparingId,
    isNativeDragOver,
    errorMessage,
    setErrorMessage,
    deletingBoard,
    setDeletingBoard,
    fileInputRef,
    handleSelectTemplate,
    handleOpenFilePicker,
    handleDropFiles,
    handleOpenRecent,
    handleToggleStar,
    handleRevealFolder,
    handlePromptRemove,
    handleConfirmRemoveFromRecents,
    handleConfirmDeleteFromDisk,
  };
}
