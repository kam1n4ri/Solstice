import { useCallback, useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { ActivePdfDocument } from '../../PdfContainer';
import { RecentPdfItem } from '../../home/PdfRecentStorage';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import {
  downloadOcrLanguageModel,
  listInstalledOcrLanguages,
} from '@/lib/pdf/pdfOcrService';

export interface PdfOcrProgressState {
  stage: string;
  currentPage: number;
  totalPages: number;
  message: string;
}

export interface PdfOcrResultState {
  filePath: string;
  fileName: string;
  fileSize?: number;
  pageCount: number;
  ocrPageCount: number;
  skippedPageCount: number;
  extractedText: string;
}

function buildDefaultOcrName(name: string): string {
  const clean = name.replace(/\.pdf$/i, '') || 'Document';
  return `${clean}-searchable.pdf`;
}

export function usePdfOcrState(currentDocument?: ActivePdfDocument | null) {
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath || null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || '');
  const [outputName, setOutputName] = useState<string>(() =>
    currentDocument?.fileName ? buildDefaultOcrName(currentDocument.fileName) : ''
  );

  const [installedLangs, setInstalledLangs] = useState<string[]>(['eng']);
  const [selectedLangs, setSelectedLangs] = useState<string[]>(['eng']);
  const [downloadingLang, setDownloadingLang] = useState<string | null>(null);
  const [dpi, setDpi] = useState<200 | 300>(200);
  const [skipTextPages, setSkipTextPages] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<PdfOcrProgressState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [result, setResult] = useState<PdfOcrResultState | null>(null);

  useEffect(() => {
    void listInstalledOcrLanguages().then((langs) => {
      if (langs.length > 0) setInstalledLangs(langs);
    });
  }, []);

  useEffect(() => {
    if (!isProcessing) return;
    let active = true;
    let unlisten: (() => void) | undefined;
    void listen<PdfOcrProgressState>('pdf-ocr-progress', (event) => {
      if (active) setProgress(event.payload);
    }).then((fn) => {
      if (active) unlisten = fn;
      else fn();
    });
    return () => {
      active = false;
      unlisten?.();
    };
  }, [isProcessing]);

  const applyLoadedDocument = useCallback((bytes: Uint8Array, name: string, path: string | null) => {
    setFilePath(path);
    setFileName(name);
    setFileData(bytes);
    setOutputName(buildDefaultOcrName(name));
    setResult(null);
    setError(null);
  }, []);

  const loadFromPath = useCallback(
    async (targetPath: string, fallbackName?: string) => {
      if (!window.solsticeAPI?.pdfReadFile) return;
      const readRes = await window.solsticeAPI.pdfReadFile(targetPath).catch(() => null);
      if (readRes?.success && readRes.data) {
        const name = fallbackName || targetPath.split(/[/\\]/).pop() || 'Document.pdf';
        applyLoadedDocument(new Uint8Array(readRes.data), name, targetPath);
      } else {
        setError(readRes?.error || 'Could not read selected PDF file.');
      }
    },
    [applyLoadedDocument]
  );

  const handleSelectFile = async () => {
    try {
      if (!window.solsticeAPI?.pdfSelectFiles) return;
      const res = await window.solsticeAPI.pdfSelectFiles({
        multiple: false,
        title: 'Select PDF Document',
      });
      if (!res.canceled && res.files.length > 0) {
        await loadFromPath(res.files[0].filePath, res.files[0].fileName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select file');
    }
  };

  const handleDropFiles = async (files: FileList) => {
    const file = files[0];
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please drop a valid PDF file.');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const droppedPath = 'path' in file && typeof file.path === 'string' ? file.path : null;
      applyLoadedDocument(new Uint8Array(buffer), file.name, droppedPath);
    } catch {
      setError('Failed to read dropped PDF file.');
    }
  };

  const handlePickRecent = async (item: RecentPdfItem) => {
    await loadFromPath(item.filePath, `${item.title.replace(/\.pdf$/i, '')}.pdf`);
  };

  useTauriFileDrop({
    enabled: !fileData && !result,
    onDropPaths: (paths) => {
      const pdfPath = paths.find((p) => p.toLowerCase().endsWith('.pdf'));
      if (pdfPath) void loadFromPath(pdfPath);
    },
    onDragChange: setIsDragOver,
  });

  const handleToggleLanguage = async (code: string) => {
    setError(null);
    if (!installedLangs.includes(code)) {
      setDownloadingLang(code);
      try {
        const updated = await downloadOcrLanguageModel(code);
        setInstalledLangs(updated);
        setSelectedLangs((prev) => (prev.includes(code) ? prev : [...prev.slice(-2), code]));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to download OCR language model.');
      } finally {
        setDownloadingLang(null);
      }
      return;
    }

    setSelectedLangs((prev) => {
      if (prev.includes(code)) {
        return prev.length > 1 ? prev.filter((l) => l !== code) : prev;
      }
      return [...prev.slice(-2), code];
    });
  };

  const handleRunOcr = async () => {
    if (!fileData) {
      setError('Please select a PDF document to scan.');
      return;
    }
    setIsProcessing(true);
    setProgress({ stage: 'rendering', currentPage: 0, totalPages: 1, message: 'Starting OCR...' });
    setError(null);

    try {
      if (!window.solsticeAPI?.pdfOcr) return;
      const cleanOut = outputName.trim() || buildDefaultOcrName(fileName || 'Document.pdf');
      const finalOut = cleanOut.toLowerCase().endsWith('.pdf') ? cleanOut : `${cleanOut}.pdf`;

      const res = await window.solsticeAPI.pdfOcr({
        filePath: filePath || undefined,
        fileData: !filePath ? fileData : undefined,
        lang: selectedLangs.join('+') || 'eng',
        dpi,
        skipTextPages,
        defaultName: finalOut,
      });

      if (res.success && res.filePath) {
        setResult({
          filePath: res.filePath,
          fileName: res.fileName || finalOut,
          fileSize: res.fileSize,
          pageCount: res.pageCount ?? 0,
          ocrPageCount: res.ocrPageCount ?? 0,
          skippedPageCount: res.skippedPageCount ?? 0,
          extractedText: res.extractedText || '',
        });
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OCR processing failed.');
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const handleReset = () => {
    setResult(null);
    setFileData(null);
    setFileName('');
    setFilePath(null);
    setOutputName('');
    setError(null);
    setProgress(null);
  };

  return {
    filePath,
    fileData,
    fileName,
    outputName,
    setOutputName,
    installedLangs,
    selectedLangs,
    downloadingLang,
    dpi,
    setDpi,
    skipTextPages,
    setSkipTextPages,
    isProcessing,
    progress,
    error,
    isDragOver,
    setIsDragOver,
    result,
    handleSelectFile,
    handleDropFiles,
    handlePickRecent,
    handleToggleLanguage,
    handleRunOcr,
    handleReset,
  };
}
