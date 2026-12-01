import { useState, useRef, useEffect, useCallback } from 'react';
import { PhotoOpenPayload, PhotoProject } from './engine/photoTypes';
import { exportProjectDataUrl, generateThumbnailDataUrl } from './engine/photoRenderer';
import { savePhotoToLocalRecents } from './home/PhotoRecentStorage';

interface UsePhotoHistoryOptions {
  initialData: PhotoOpenPayload;
}

export function usePhotoHistory({ initialData }: UsePhotoHistoryOptions) {
  const [project, setProject] = useState<PhotoProject>(initialData.project);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    initialData.project.layers[initialData.project.layers.length - 1]?.id || null
  );
  const [filePath, setFilePath] = useState<string | null>(initialData.filePath);
  const [sourcePath, setSourcePath] = useState<string | null>(initialData.sourcePath);
  const [statusText, setStatusText] = useState('Saved');
  const [isDirty, setIsDirty] = useState(false);

  const historyRef = useRef<PhotoProject[]>([initialData.project]);
  const historyIndexRef = useRef<number>(0);
  const [historyMeta, setHistoryMeta] = useState({ index: 0, total: 1 });

  const projectRef = useRef(project);
  projectRef.current = project;
  const filePathRef = useRef(filePath);
  filePathRef.current = filePath;
  const sourcePathRef = useRef(sourcePath);
  sourcePathRef.current = sourcePath;
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingRef = useRef(false);

  const syncHistoryMeta = () => {
    setHistoryMeta({ index: historyIndexRef.current, total: historyRef.current.length });
  };

  const flushAutoSave = useCallback(async (force = false) => {
    if (isSavingRef.current && !force) return;
    if (!isDirtyRef.current && !force) return;
    isSavingRef.current = true;
    setStatusText('Saving...');

    try {
      const current = projectRef.current;
      let thumbnailDataUrl = current.thumbnailDataUrl;
      try {
        thumbnailDataUrl = generateThumbnailDataUrl(current);
      } catch {
        // Ignore thumbnail generation error
      }
      const snapshot: PhotoProject = { ...current, thumbnailDataUrl, updatedAt: Date.now() };
      const json = JSON.stringify(snapshot);

      if (window.solsticeAPI?.photoAutoSave) {
        const res = await window.solsticeAPI.photoAutoSave({
          projectJson: json,
          title: current.title || 'Untitled photo',
          currentPath: filePathRef.current || undefined,
          sourcePath: sourcePathRef.current || undefined,
        });
        if (res.success && res.filePath) {
          setFilePath(res.filePath);
          filePathRef.current = res.filePath;
          setSourcePath(null);
          sourcePathRef.current = null;
          savePhotoToLocalRecents(res.title || current.title, res.filePath, snapshot);
          setIsDirty(false);
          setStatusText('All changes saved');
          return;
        }
      }

      savePhotoToLocalRecents(current.title, filePathRef.current, snapshot);
      setIsDirty(false);
      setStatusText('Saved locally');
    } catch {
      setStatusText('Save failed');
    } finally {
      isSavingRef.current = false;
    }
  }, []);

  const scheduleAutoSave = useCallback(() => {
    setIsDirty(true);
    setStatusText('Unsaved changes');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      flushAutoSave();
    }, 1100);
  }, [flushAutoSave]);

  const commitProject = useCallback(
    (updater: (prev: PhotoProject) => PhotoProject, recordHistory = true) => {
      const next = { ...updater(projectRef.current), updatedAt: Date.now() };
      setProject(next);
      projectRef.current = next;

      if (recordHistory) {
        const sliced = historyRef.current.slice(0, historyIndexRef.current + 1);
        sliced.push(next);
        if (sliced.length > 40) sliced.shift();
        historyRef.current = sliced;
        historyIndexRef.current = sliced.length - 1;
        syncHistoryMeta();
      }
      scheduleAutoSave();
    },
    [scheduleAutoSave]
  );

  const undo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    const target = historyRef.current[historyIndexRef.current];
    setProject(target);
    projectRef.current = target;
    syncHistoryMeta();
    scheduleAutoSave();
  }, [scheduleAutoSave]);

  const redo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    const target = historyRef.current[historyIndexRef.current];
    setProject(target);
    projectRef.current = target;
    syncHistoryMeta();
    scheduleAutoSave();
  }, [scheduleAutoSave]);

  useEffect(() => {
    const unsub = window.solsticeAPI?.onSaveAndCloseRequested?.(async () => {
      if (isDirtyRef.current) await flushAutoSave(true);
      window.solsticeAPI?.closeWindow?.(true);
    });
    return () => {
      unsub?.();
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [flushAutoSave]);

  useEffect(() => {
    if (initialData.sourcePath && !initialData.filePath) {
      setIsDirty(true);
      flushAutoSave(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExport = useCallback(
    async (format: 'png' | 'jpg' | 'webp' | 'solphoto') => {
      const current = projectRef.current;
      const mime =
        format === 'jpg'
          ? 'image/jpeg'
          : format === 'webp'
          ? 'image/webp'
          : 'image/png';

      let dataBase64 = '';
      if (format === 'solphoto') {
        dataBase64 = JSON.stringify(current, null, 2);
      } else {
        const url = exportProjectDataUrl(current, mime);
        dataBase64 = url.split(',')[1] || '';
      }

      if (window.solsticeAPI?.photoExportFile) {
        await window.solsticeAPI.photoExportFile({
          title: current.title || 'Untitled photo',
          format,
          dataBase64,
        });
      }
    },
    []
  );

  return {
    project,
    selectedLayerId,
    setSelectedLayerId,
    filePath,
    statusText,
    isDirty,
    canUndo: historyMeta.index > 0,
    canRedo: historyMeta.index < historyMeta.total - 1,
    commitProject,
    undo,
    redo,
    flushAutoSave,
    handleExport,
  };
}
