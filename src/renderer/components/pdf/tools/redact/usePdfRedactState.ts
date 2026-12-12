import { useCallback, useEffect, useState } from 'react';
import { PdfRedactBox } from '@shared/types';
import { ActivePdfDocument } from '../../PdfContainer';
import { RecentPdfItem } from '../../home/PdfRecentStorage';
import { pdfjsLib, PDFDocumentProxy } from '../../pdfjsSetup';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';

export interface RedactMark extends PdfRedactBox {
  id: string;
}

export interface PdfRedactResultState {
  filePath: string;
  fileName: string;
  fileSize?: number;
  redactedPageCount: number;
}

function buildDefaultRedactedName(name: string): string {
  const clean = name.replace(/\.pdf$/i, '') || 'Document';
  return `${clean}-redacted.pdf`;
}

export function usePdfRedactState(currentDocument?: ActivePdfDocument | null) {
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath || null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || '');
  const [outputName, setOutputName] = useState<string>(() =>
    currentDocument?.fileName ? buildDefaultRedactedName(currentDocument.fileName) : ''
  );

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [marks, setMarks] = useState<RedactMark[]>([]);
  const [colorHex, setColorHex] = useState<'#141416' | '#ffffff'>('#141416');

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [result, setResult] = useState<PdfRedactResultState | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;
    if (!fileData) {
      setPdfDoc((prev) => {
        prev?.destroy?.().catch(() => {});
        return null;
      });
      setNumPages(0);
      return;
    }

    void pdfjsLib
      .getDocument({ data: fileData.slice(0) })
      .promise.then((doc) => {
        if (cancelled) {
          void doc.destroy();
          return;
        }
        loadedDoc = doc;
        setPdfDoc((prev) => {
          if (prev && prev !== doc) prev.destroy?.().catch(() => {});
          return doc;
        });
        setNumPages(doc.numPages);
      })
      .catch(() => {
        if (!cancelled) setError('Could not preview PDF pages for redaction.');
      });

    return () => {
      cancelled = true;
      if (loadedDoc) {
        loadedDoc.destroy?.().catch(() => {});
        loadedDoc = null;
      }
    };
  }, [fileData]);

  const applyLoadedDocument = useCallback((bytes: Uint8Array, name: string, path: string | null) => {
    setFilePath(path);
    setFileName(name);
    setFileData(bytes);
    setOutputName(buildDefaultRedactedName(name));
    setMarks([]);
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

  const addMark = useCallback(
    (box: Omit<PdfRedactBox, 'colorHex'>) => {
      setMarks((prev) => [
        ...prev,
        {
          ...box,
          colorHex,
          id: `redact-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        },
      ]);
      setError(null);
    },
    [colorHex]
  );

  const removeMark = useCallback((id: string) => {
    setMarks((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const clearMarks = useCallback(() => {
    setMarks([]);
  }, []);

  const handleApplyRedactions = async () => {
    if (!fileData) return;
    if (marks.length === 0) {
      setError('Drag across at least one sensitive area to mark it for redaction.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      if (!window.solsticeAPI?.pdfRedact) return;
      const cleanOut = outputName.trim() || buildDefaultRedactedName(fileName || 'Document.pdf');
      const finalOut = cleanOut.toLowerCase().endsWith('.pdf') ? cleanOut : `${cleanOut}.pdf`;

      const res = await window.solsticeAPI.pdfRedact({
        filePath: filePath || undefined,
        fileData: !filePath ? fileData : undefined,
        boxes: marks.map(({ pageNumber, xRatio, yRatio, widthRatio, heightRatio, colorHex: hex }) => ({
          pageNumber,
          xRatio,
          yRatio,
          widthRatio,
          heightRatio,
          colorHex: hex,
        })),
        defaultName: finalOut,
      });

      if (res.success && res.filePath) {
        setResult({
          filePath: res.filePath,
          fileName: res.fileName || finalOut,
          fileSize: res.fileSize,
          redactedPageCount: res.redactedPageCount ?? 1,
        });
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Redaction failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setFileData(null);
    setFileName('');
    setFilePath(null);
    setOutputName('');
    setMarks([]);
    setError(null);
  };

  return {
    fileData,
    fileName,
    outputName,
    setOutputName,
    pdfDoc,
    numPages,
    marks,
    colorHex,
    setColorHex,
    isProcessing,
    error,
    isDragOver,
    setIsDragOver,
    result,
    handleSelectFile,
    handleDropFiles,
    handlePickRecent,
    addMark,
    removeMark,
    clearMarks,
    handleApplyRedactions,
    handleReset,
  };
}
