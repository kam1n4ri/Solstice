import { useState, useEffect, useMemo, useCallback } from 'react';
import { ActivePdfDocument } from '../../PdfContainer';
import { pdfjsLib, PDFDocumentProxy } from '../../pdfjsSetup';
import { SplitMode, SplitResultFile } from './PdfSplitTypes';
import { RecentPdfItem } from '../../home/PdfRecentStorage';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import {
  buildGroupsFromCuts,
  buildIntervalCuts,
  executeSplitApi,
  expandGroupsToPageSet,
  formatGroupsAsRanges,
  parseCustomRangeText,
  selectedSetToRangeText,
} from './pdfSplitRangeUtils';

interface UsePdfSplitStateProps {
  currentDocument?: ActivePdfDocument | null;
}

/** Manages simplified 3-mode Split PDF state (Visual Cuts, Pick Pages, Every Page). */
export function usePdfSplitState({ currentDocument }: UsePdfSplitStateProps) {
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath || null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || 'Document.pdf');
  const [totalPages, setTotalPages] = useState<number>(0);
  const [docProxy, setDocProxy] = useState<PDFDocumentProxy | null>(null);

  const [mode, setMode] = useState<SplitMode>('cuts');
  const [cutAfterPages, setCutAfterPages] = useState<number[]>([]);
  const [customRangeText, setCustomRangeText] = useState<string>('');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [splitResults, setSplitResults] = useState<SplitResultFile[] | null>(null);

  useEffect(() => {
    if (!fileData) {
      setDocProxy(null);
      setTotalPages(0);
      setCutAfterPages([]);
      setCustomRangeText('');
      return;
    }
    let isCancelled = false;
    let loadedProxy: PDFDocumentProxy | null = null;

    pdfjsLib
      .getDocument({ data: fileData.slice() })
      .promise.then((proxy) => {
        if (isCancelled) {
          proxy.destroy().catch(() => {});
          return;
        }
        loadedProxy = proxy;
        setDocProxy(proxy);
        const count = proxy.numPages;
        setTotalPages(count);
        // Default cut right in half for multi-page PDFs so users immediately understand the visual cut.
        setCutAfterPages(count > 1 ? [Math.ceil(count / 2)] : []);
        setCustomRangeText(count > 1 ? `1-${Math.min(count, 2)}` : '1');
      })
      .catch(() => {
        if (!isCancelled) setError('Could not read pages from this PDF document.');
      });

    return () => {
      isCancelled = true;
      loadedProxy?.destroy?.().catch(() => {});
    };
  }, [fileData]);

  const cutGroups = useMemo(
    () => buildGroupsFromCuts(cutAfterPages, totalPages),
    [cutAfterPages, totalPages]
  );

  const customGroups = useMemo(
    () => parseCustomRangeText(customRangeText, totalPages),
    [customRangeText, totalPages]
  );

  const selectedPageSet = useMemo(
    () => expandGroupsToPageSet(customGroups),
    [customGroups]
  );

  const toggleCutAfterPage = useCallback(
    (pageNumber: number) => {
      if (pageNumber < 1 || pageNumber >= totalPages) return;
      setCutAfterPages((prev) =>
        prev.includes(pageNumber)
          ? prev.filter((c) => c !== pageNumber)
          : [...prev, pageNumber].sort((a, b) => a - b)
      );
    },
    [totalPages]
  );

  const applyHalfSplit = useCallback(() => {
    setCutAfterPages(totalPages > 1 ? [Math.ceil(totalPages / 2)] : []);
  }, [totalPages]);

  const applyIntervalCuts = useCallback(
    (everyPages: number) => {
      setCutAfterPages(buildIntervalCuts(everyPages, totalPages));
    },
    [totalPages]
  );

  const clearCuts = useCallback(() => {
    setCutAfterPages([]);
  }, []);

  const toggleCustomPage = useCallback(
    (pageNumber: number) => {
      const next = new Set(selectedPageSet);
      if (next.has(pageNumber)) next.delete(pageNumber);
      else next.add(pageNumber);
      setCustomRangeText(selectedSetToRangeText(next));
    },
    [selectedPageSet]
  );

  const loadFromPath = useCallback(async (targetPath: string, fallbackName?: string) => {
    if (!window.solsticeAPI?.pdfReadFile) return;
    const readRes = await window.solsticeAPI.pdfReadFile(targetPath).catch(() => null);
    if (readRes?.success && readRes.data) {
      setFilePath(targetPath);
      setFileName(fallbackName || targetPath.split(/[/\\]/).pop() || 'Document.pdf');
      setFileData(new Uint8Array(readRes.data));
      setSplitResults(null);
      setError(null);
    } else {
      setError(readRes?.error || 'Could not read selected PDF file.');
    }
  }, []);

  const handleSelectFile = async () => {
    try {
      if (!window.solsticeAPI?.pdfSelectFiles) return;
      const res = await window.solsticeAPI.pdfSelectFiles({
        multiple: false,
        title: 'Select PDF to Split',
      });
      if (!res.canceled && res.files.length > 0) {
        await loadFromPath(res.files[0].filePath, res.files[0].fileName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select PDF file');
    }
  };

  const handleDropFiles = async (droppedFiles: FileList) => {
    const file = droppedFiles[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please drop a valid PDF file.');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const droppedPath =
        'path' in file && typeof file.path === 'string' ? file.path : null;
      setFilePath(droppedPath);
      setFileName(file.name);
      setFileData(new Uint8Array(buffer));
      setSplitResults(null);
      setError(null);
    } catch {
      setError('Failed to load dropped PDF file.');
    }
  };

  const handlePickRecent = async (item: RecentPdfItem) => {
    const display = `${item.title.replace(/\.pdf$/i, '')}.pdf`;
    await loadFromPath(item.filePath, display);
  };

  useTauriFileDrop({
    enabled: !fileData && !splitResults,
    onDropPaths: (paths) => {
      const pdfPath = paths.find((p) => p.toLowerCase().endsWith('.pdf'));
      if (pdfPath) loadFromPath(pdfPath);
    },
    onDragChange: setIsDragOver,
  });

  const handleSplit = async () => {
    if (!fileData) return;
    const activeGroups = mode === 'cuts' ? cutGroups : customGroups;
    if (mode !== 'every-page' && activeGroups.length === 0) {
      setError('Select at least one page or range to split.');
      return;
    }
    if (mode === 'cuts' && cutAfterPages.length === 0) {
      setError('Click between any two pages to place at least one cut line.');
      return;
    }

    setIsProcessing(true);
    setError(null);
    try {
      const res = await executeSplitApi({
        filePath,
        fileData,
        mode: mode === 'every-page' ? 'extract-all' : 'ranges',
        ranges: mode === 'cuts' ? formatGroupsAsRanges(cutGroups) : customRangeText,
        fileName,
      });
      if (res.results) {
        setSplitResults(res.results);
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to split PDF document.');
    } finally {
      setIsProcessing(false);
    }
  };

  return {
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
  };
}
