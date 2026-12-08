import { useState, useRef, useCallback, useEffect } from 'react';
import { PdfAnnotation } from './annotations/PdfAnnotationTypes';
import { syncRecentPdf } from './pdfFileOpsHelper';
import { ensurePdfCleanBaseRaw, savePdfEditorState } from '@/lib/pdf/pdfEditorStateIpc';
import { makeEditorFingerprint, usePdfHydration } from './usePdfHydration';

interface UsePdfFileOpsProps {
  initialFilePath: string | null;
  initialFileName: string;
  documentData: Uint8Array;
  annotations: PdfAnnotation[];
  rotation?: number;
  exportDocumentWithAnnotations: (baseData: Uint8Array, rotationDelta?: number) => Promise<Uint8Array>;
  onHydrate?: (annotations: PdfAnnotation[], rotation: number) => void;
}

/**
 * Manages isolated working-copy persistence: instant sidecar JSON saves, clean-base preservation,
 * serialized PDF baking without UI stalls, and atomic disk renames.
 */
export function usePdfFileOps({
  initialFilePath,
  initialFileName,
  documentData,
  annotations,
  rotation = 0,
  exportDocumentWithAnnotations,
  onHydrate,
}: UsePdfFileOpsProps) {
  const [filePath, setFilePath] = useState<string | null>(initialFilePath);
  const [fileName, setFileName] = useState<string>(initialFileName);
  const [title, setTitleState] = useState<string>(
    initialFileName.replace(/\.pdf$/i, '') || 'Untitled document'
  );
  const [statusText, setStatusText] = useState<string>('All changes saved');

  const bakeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sidecarTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isDirtyRef = useRef<boolean>(false);
  const isHydratedRef = useRef<boolean>(!initialFilePath);
  const ensuredCleanBaseRef = useRef<boolean>(false);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);

  const currentFilePathRef = useRef<string | null>(initialFilePath);
  currentFilePathRef.current = filePath;

  const currentTitleRef = useRef<string>(
    initialFileName.replace(/\.pdf$/i, '') || 'Untitled document'
  );
  const cleanBaseRef = useRef<Uint8Array>(documentData);
  const annotationsRef = useRef<PdfAnnotation[]>(annotations);
  annotationsRef.current = annotations;
  const rotationRef = useRef<number>(rotation);
  rotationRef.current = rotation;
  const exportFnRef = useRef(exportDocumentWithAnnotations);
  exportFnRef.current = exportDocumentWithAnnotations;
  const lastSidecarFingerprintRef = useRef<string>(makeEditorFingerprint([], 0));

  const cleanBaseData = usePdfHydration({
    initialFilePath,
    documentData,
    cleanBaseRef,
    lastSidecarFingerprintRef,
    isHydratedRef,
    ensuredCleanBaseRef,
    onHydrate,
  });

  const performRename = useCallback(
    async (newTitle: string): Promise<{ success: boolean; newPath?: string }> => {
      const cleanTitle = newTitle.replace(/\.pdf$/i, '').trim();
      if (!cleanTitle) return { success: false };

      const oldPath = currentFilePathRef.current;
      if (!oldPath) return { success: false };

      const currentDiskBase = oldPath.split(/[/\\]/).pop()?.replace(/\.pdf$/i, '');
      if (currentDiskBase === cleanTitle) {
        return { success: true, newPath: oldPath };
      }

      if (window.solsticeAPI?.pdfRenameFile) {
        setStatusText('Saving...');
        const res = await window.solsticeAPI.pdfRenameFile({ oldPath, newTitle: cleanTitle });
        if (res.success && res.newPath) {
          currentFilePathRef.current = res.newPath;
          currentTitleRef.current = cleanTitle;
          setFilePath(res.newPath);
          setFileName(res.newFileName || `${cleanTitle}.pdf`);
          setTitleState(cleanTitle);
          syncRecentPdf(oldPath, res.newPath, cleanTitle);
          if (!isDirtyRef.current) setStatusText('All changes saved');
          return { success: true, newPath: res.newPath };
        }
        console.error('Failed to rename PDF:', res.error || 'Unknown error');
        setStatusText('Error saving');
      }
      return { success: false };
    },
    []
  );

  const flushSidecarOnly = useCallback(async () => {
    const path = currentFilePathRef.current;
    if (!path) return;
    if (!ensuredCleanBaseRef.current && (annotationsRef.current.length > 0 || rotationRef.current !== 0)) {
      await ensurePdfCleanBaseRaw(path, cleanBaseRef.current).catch(() => {});
      ensuredCleanBaseRef.current = true;
    }
    await savePdfEditorState(path, annotationsRef.current, rotationRef.current);
  }, []);

  const executeAutoSave = useCallback(async (): Promise<boolean> => {
    if (!isDirtyRef.current || !window.solsticeAPI?.pdfSaveFile) return true;
    try {
      setStatusText('Saving...');
      const targetTitle = currentTitleRef.current.replace(/\.pdf$/i, '').trim() || 'Untitled';
      let oldPath = currentFilePathRef.current;

      if (oldPath) {
        const diskBase = oldPath.split(/[/\\]/).pop()?.replace(/\.pdf$/i, '');
        if (diskBase !== targetTitle) {
          const renamed = await performRename(targetTitle);
          if (renamed.success && renamed.newPath) oldPath = renamed.newPath;
        }
      }

      const targetPath = oldPath || undefined;
      const targetName = `${targetTitle}.pdf`;
      await flushSidecarOnly();

      const finalBytes = await exportFnRef.current(cleanBaseRef.current, rotationRef.current);
      const res = await window.solsticeAPI.pdfSaveFile({
        filePath: targetPath,
        fileName: targetName,
        title: targetTitle,
        data: finalBytes,
      });

      const actualPath = res.filePath || targetPath;
      if (res.success && actualPath) {
        if (actualPath !== oldPath) {
          setFilePath(actualPath);
          setFileName(res.fileName || targetName);
          currentFilePathRef.current = actualPath;
        }
        syncRecentPdf(oldPath, actualPath, targetTitle, finalBytes.length);
        isDirtyRef.current = false;
        setStatusText('All changes saved');
        return true;
      }

      console.error('Failed to auto-save PDF:', res.error || 'Unknown save error');
      setStatusText('Error saving');
      return false;
    } catch (err) {
      console.error('Failed to auto-save PDF:', err);
      setStatusText('Error saving');
      return false;
    }
  }, [performRename, flushSidecarOnly]);

  const flushAutoSave = useCallback(async (): Promise<boolean> => {
    if (sidecarTimerRef.current) {
      clearTimeout(sidecarTimerRef.current);
      sidecarTimerRef.current = null;
    }
    if (bakeTimerRef.current) {
      clearTimeout(bakeTimerRef.current);
      bakeTimerRef.current = null;
    }
    if (inFlightSaveRef.current) {
      await inFlightSaveRef.current.catch(() => false);
    }
    if (!isDirtyRef.current) return true;
    const job = executeAutoSave().finally(() => {
      if (inFlightSaveRef.current === job) inFlightSaveRef.current = null;
    });
    inFlightSaveRef.current = job;
    return await job;
  }, [executeAutoSave]);

  const flushAutoSaveRef = useRef(flushAutoSave);
  flushAutoSaveRef.current = flushAutoSave;

  const scheduleAutoSave = useCallback(() => {
    isDirtyRef.current = true;
    setStatusText('Unsaved changes');

    if (sidecarTimerRef.current) clearTimeout(sidecarTimerRef.current);
    sidecarTimerRef.current = setTimeout(() => {
      void flushSidecarOnly();
    }, 350);

    if (bakeTimerRef.current) clearTimeout(bakeTimerRef.current);
    bakeTimerRef.current = setTimeout(() => {
      void flushAutoSaveRef.current();
    }, 3000);
  }, [flushSidecarOnly]);

  const handleTitleChange = useCallback(
    (newTitle: string) => {
      setTitleState(newTitle);
      currentTitleRef.current = newTitle;
      scheduleAutoSave();
    },
    [scheduleAutoSave]
  );

  const commitTitleRename = useCallback(
    async (committedTitle?: string) => {
      const cleanTitle = (committedTitle ?? currentTitleRef.current).replace(/\.pdf$/i, '').trim();
      if (!cleanTitle) return;
      setTitleState(cleanTitle);
      currentTitleRef.current = cleanTitle;
      const renameRes = await performRename(cleanTitle);
      if (renameRes.success || isDirtyRef.current) await flushAutoSaveRef.current();
    },
    [performRename]
  );

  // Schedule non-blocking sidecar + deferred bake ONLY when actual annotations or rotation change
  useEffect(() => {
    if (!isHydratedRef.current) return;
    const nextFp = makeEditorFingerprint(annotations, rotation);
    if (nextFp === lastSidecarFingerprintRef.current) return;
    lastSidecarFingerprintRef.current = nextFp;
    scheduleAutoSave();
  }, [annotations, rotation, scheduleAutoSave]);

  useEffect(() => () => {
    if (sidecarTimerRef.current) clearTimeout(sidecarTimerRef.current);
    if (bakeTimerRef.current) clearTimeout(bakeTimerRef.current);
    void flushAutoSaveRef.current();
  }, []);

  const handleRevealFolder = useCallback(() => {
    const targetPath = currentFilePathRef.current || filePath;
    if (targetPath && window.solsticeAPI?.revealInFolder) {
      window.solsticeAPI.revealInFolder(targetPath);
    }
  }, [filePath]);

  const handleExport = useCallback(async () => {
    if (!window.solsticeAPI?.pdfExportFile) return;
    try {
      setStatusText('Exporting...');
      const finalBytes = await exportFnRef.current(cleanBaseRef.current, rotationRef.current);
      const defaultName = `${currentTitleRef.current.replace(/\.pdf$/i, '').trim() || 'Document'}.pdf`;
      const res = await window.solsticeAPI.pdfExportFile({ data: finalBytes, defaultName });
      if (res.success && !res.canceled) {
        setStatusText('Exported successfully');
        setTimeout(() => setStatusText(isDirtyRef.current ? 'Unsaved changes' : 'All changes saved'), 3000);
      } else if (res.canceled) {
        setStatusText(isDirtyRef.current ? 'Unsaved changes' : 'All changes saved');
      } else {
        setStatusText('Export failed');
      }
    } catch (err) {
      console.error('Failed to export PDF:', err);
      setStatusText('Export failed');
    }
  }, []);

  const saveNow = useCallback(async () => {
    const ok = await flushAutoSaveRef.current();
    if (ok && !isDirtyRef.current) {
      setStatusText('Saved');
      setTimeout(() => {
        if (!isDirtyRef.current) setStatusText('All changes saved');
      }, 1500);
    }
  }, []);

  return {
    filePath, fileName, title, cleanBaseData,
    setTitle: handleTitleChange,
    commitTitleRename, statusText,
    handleRevealFolder, handleExport, flushAutoSave, saveNow,
  };
}
