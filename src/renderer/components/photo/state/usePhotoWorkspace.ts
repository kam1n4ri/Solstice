import { useCallback, useEffect, useRef, useState } from 'react';
import { PhotoDocument, PhotoRecentItem } from '@shared/types/photo';
import {
  createBlankDocument,
  createDocumentFromAsset,
  createImageLayer,
} from './photoDefaults';
import { insertLayerAboveSelected } from './photoLayerOps';

export interface PhotoHistoryEntry {
  id: string;
  label: string;
  doc: PhotoDocument;
  timestamp: number;
}

export interface PhotoTabState {
  id: string;
  doc: PhotoDocument;
  history: PhotoHistoryEntry[];
  historyIndex: number;
  dirty: boolean;
  saveStatus: 'saved' | 'saving' | 'unsaved';
}

const MAX_HISTORY = 50;

function makeHistoryEntry(label: string, doc: PhotoDocument): PhotoHistoryEntry {
  return {
    id: `h_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    label,
    doc: structuredClone(doc),
    timestamp: Date.now(),
  };
}

function createTab(doc: PhotoDocument, initialLabel = 'Opened'): PhotoTabState {
  return {
    id: doc.id,
    doc,
    history: [makeHistoryEntry(initialLabel, doc)],
    historyIndex: 0,
    dirty: false,
    saveStatus: doc.filePath ? 'saved' : 'unsaved',
  };
}

export function usePhotoWorkspace(
  capturePreview?: (doc: PhotoDocument) => string | undefined,
  ensureAssetsPersisted?: (doc: PhotoDocument) => Promise<void>,
  onHistoryRestore?: (doc: PhotoDocument) => void
) {
  const [tabs, setTabs] = useState<PhotoTabState[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [recentProjects, setRecentProjects] = useState<PhotoRecentItem[]>([]);
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const activeTabIdRef = useRef(activeTabId);
  activeTabIdRef.current = activeTabId;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  const refreshRecents = useCallback(async () => {
    if (!window.solsticeAPI?.photoListRecent) return;
    const list = await window.solsticeAPI.photoListRecent();
    setRecentProjects(list);
  }, []);

  useEffect(() => {
    refreshRecents();
  }, [refreshRecents]);

  const activeTab = tabs.find((t) => t.id === activeTabId) || null;
  const activeDoc = activeTab?.doc || null;

  const saveTabToDisk = useCallback(
    async (tabId: string) => {
      const target = tabsRef.current.find((t) => t.id === tabId);
      if (!target || !window.solsticeAPI?.photoSaveProject) return;

      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, saveStatus: 'saving' } : t))
      );

      // Persist ONLY the active layer/mask assets referenced by this save (never intermediate strokes)
      if (ensureAssetsPersisted) {
        try {
          await ensureAssetsPersisted(target.doc);
        } catch (err) {
          console.error('Failed to persist photo assets before save:', err);
        }
      }

      let filePath = target.doc.filePath;
      const json = JSON.stringify(target.doc);
      const previewBase64 = capturePreview?.(target.doc);

      if (!filePath && window.solsticeAPI.photoCreateProject) {
        const created = await window.solsticeAPI.photoCreateProject(target.doc.title, json);
        if (created.success && created.filePath) {
          filePath = created.filePath;
          const docWithPath = { ...target.doc, filePath };
          await window.solsticeAPI.photoSaveProject(filePath, JSON.stringify(docWithPath), previewBase64);
          setTabs((prev) =>
            prev.map((t) =>
              t.id === tabId
                ? { ...t, doc: { ...t.doc, filePath }, dirty: false, saveStatus: 'saved' }
                : t
            )
          );
          refreshRecents();
          return;
        }
      }

      if (filePath) {
        const res = await window.solsticeAPI.photoSaveProject(filePath, json, previewBase64);
        if (res.success) {
          setTabs((prev) =>
            prev.map((t) => (t.id === tabId ? { ...t, dirty: false, saveStatus: 'saved' } : t))
          );
          refreshRecents();
          return;
        }
      }

      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, saveStatus: 'unsaved' } : t))
      );
    },
    [capturePreview, ensureAssetsPersisted, refreshRecents]
  );

  // Debounced auto-save for active tab
  useEffect(() => {
    if (!activeTab || !activeTab.dirty) return;
    const id = activeTab.id;
    const timer = window.setTimeout(() => {
      void saveTabToDisk(id);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [activeTab, saveTabToDisk]);

  const openFile = useCallback(
    async (filePath?: string) => {
      if (!window.solsticeAPI?.photoOpenFile) return;
      setLoadingMessage('Opening lossless image...');
      try {
        const res = await window.solsticeAPI.photoOpenFile(filePath);
        if (res.canceled) return;
        if (!res.success) {
          showToast(res.error || 'Could not open image');
          return;
        }

        // Focus existing tab if this working copy is already open
        if (res.filePath) {
          const existing = tabsRef.current.find((t) => t.doc.filePath === res.filePath);
          if (existing) {
            setActiveTabId(existing.id);
            return;
          }
        }

        let doc: PhotoDocument;
        if (res.kind === 'project' && res.projectJson) {
          doc = JSON.parse(res.projectJson) as PhotoDocument;
          doc.filePath = res.filePath || doc.filePath;
        } else if (res.asset) {
          doc = createDocumentFromAsset(res.asset, res.filePath, res.fileName);
          if (res.filePath && window.solsticeAPI.photoSaveProject) {
            await window.solsticeAPI.photoSaveProject(res.filePath, JSON.stringify(doc));
          }
        } else {
          showToast('Unsupported photo format');
          return;
        }

        const tab = createTab(doc, res.kind === 'project' ? 'Opened Project' : 'Imported Image');
        setTabs((prev) => [...prev, tab]);
        setActiveTabId(tab.id);
        refreshRecents();
      } catch (err) {
        showToast(`Open failed: ${String(err)}`);
      } finally {
        setLoadingMessage(null);
      }
    },
    [refreshRecents, showToast]
  );

  const createNewCanvas = useCallback(
    async (opts: {
      title: string;
      width: number;
      height: number;
      dpi: number;
      background: PhotoDocument['background'];
      backgroundColor?: string;
    }) => {
      const doc = createBlankDocument(opts);
      if (window.solsticeAPI?.photoCreateProject) {
        const created = await window.solsticeAPI.photoCreateProject(doc.title, JSON.stringify(doc));
        if (created.success && created.filePath) {
          doc.filePath = created.filePath;
          await window.solsticeAPI.photoSaveProject?.(created.filePath, JSON.stringify(doc));
        }
      }
      const tab = createTab(doc, 'New Canvas');
      setTabs((prev) => [...prev, tab]);
      setActiveTabId(tab.id);
      refreshRecents();
    },
    [refreshRecents]
  );

  const placeImageLayer = useCallback(
    async (filePath?: string) => {
      const curId = activeTabIdRef.current;
      if (!curId || !window.solsticeAPI?.photoImportLayerImage) return;
      const asset = await window.solsticeAPI.photoImportLayerImage(filePath);
      if (!asset) return;
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== curId) return t;
          const layer = createImageLayer(asset, t.doc.width, t.doc.height);
          const nextDoc = insertLayerAboveSelected(t.doc, layer);
          const truncated = t.history.slice(0, t.historyIndex + 1);
          const nextHistory = [...truncated, makeHistoryEntry(`Place ${layer.name}`, nextDoc)].slice(-MAX_HISTORY);
          return {
            ...t,
            doc: nextDoc,
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
            dirty: true,
            saveStatus: 'unsaved',
          };
        })
      );
    },
    []
  );

  /** Updates live state during slider/handle dragging without creating a history step per frame. */
  const previewDocChange = useCallback((updater: (doc: PhotoDocument) => PhotoDocument) => {
    const curId = activeTabIdRef.current;
    if (!curId) return;
    setTabs((prev) =>
      prev.map((t) => (t.id === curId ? { ...t, doc: updater(t.doc), dirty: true, saveStatus: 'unsaved' } : t))
    );
  }, []);

  /** Commits a discrete edit onto the Undo/Redo history stack. */
  const commitDocChange = useCallback(
    (label: string, updater: (doc: PhotoDocument) => PhotoDocument) => {
      const curId = activeTabIdRef.current;
      if (!curId) return;
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== curId) return t;
          const nextDoc = updater(t.doc);
          const truncated = t.history.slice(0, t.historyIndex + 1);
          const nextHistory = [...truncated, makeHistoryEntry(label, nextDoc)].slice(-MAX_HISTORY);
          return {
            ...t,
            doc: nextDoc,
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
            dirty: true,
            saveStatus: 'unsaved',
          };
        })
      );
    },
    []
  );

  /** Commits the already-previewed doc state onto the Undo/Redo stack (e.g. on slider/drag release). */
  const pushCurrentSnapshot = useCallback((label: string) => {
    const curId = activeTabIdRef.current;
    if (!curId) return;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== curId) return t;
        const truncated = t.history.slice(0, t.historyIndex + 1);
        const nextHistory = [...truncated, makeHistoryEntry(label, t.doc)].slice(-MAX_HISTORY);
        return { ...t, history: nextHistory, historyIndex: nextHistory.length - 1 };
      })
    );
  }, []);

  const jumpToHistory = useCallback((index: number) => {
    const curId = activeTabIdRef.current;
    if (!curId) return;
    const currentTab = tabsRef.current.find((t) => t.id === curId);
    if (currentTab && currentTab.history.length > 0) {
      const clamped = Math.max(0, Math.min(currentTab.history.length - 1, index));
      onHistoryRestore?.(currentTab.history[clamped].doc);
    }
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== curId) return t;
        const clamped = Math.max(0, Math.min(t.history.length - 1, index));
        return {
          ...t,
          doc: structuredClone(t.history[clamped].doc),
          historyIndex: clamped,
          dirty: true,
          saveStatus: 'unsaved',
        };
      })
    );
  }, [onHistoryRestore]);

  const undo = useCallback(() => {
    const cur = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (cur && cur.historyIndex > 0) jumpToHistory(cur.historyIndex - 1);
  }, [jumpToHistory]);

  const redo = useCallback(() => {
    const cur = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (cur && cur.historyIndex < cur.history.length - 1) jumpToHistory(cur.historyIndex + 1);
  }, [jumpToHistory]);

  const closeTab = useCallback(
    async (tabId: string) => {
      const target = tabsRef.current.find((t) => t.id === tabId);
      if (target?.dirty) {
        await saveTabToDisk(tabId);
      }
      setTabs((prev) => {
        const next = prev.filter((t) => t.id !== tabId);
        if (activeTabIdRef.current === tabId) {
          setActiveTabId(next[next.length - 1]?.id ?? null);
        }
        return next;
      });
    },
    [saveTabToDisk]
  );

  return {
    tabs,
    activeTab,
    activeDoc,
    activeTabId,
    setActiveTabId,
    recentProjects,
    refreshRecents,
    loadingMessage,
    toast,
    showToast,
    openFile,
    createNewCanvas,
    placeImageLayer,
    previewDocChange,
    commitDocChange,
    pushCurrentSnapshot,
    jumpToHistory,
    undo,
    redo,
    closeTab,
    saveActiveTab: () => (activeTabId ? saveTabToDisk(activeTabId) : Promise.resolve()),
  };
}
