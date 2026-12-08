import { useCallback, useState } from 'react';
import { PdfCompressionPreset } from '@shared/types';
import { ActivePdfDocument } from '../../PdfContainer';
import { RecentPdfItem } from '../../home/PdfRecentStorage';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';

export interface PdfCompressResultState {
  filePath: string;
  fileName: string;
  originalSize: number;
  compressedSize: number;
  pageCount?: number;
  alreadyOptimal?: boolean;
}

function buildDefaultCompressedName(name: string): string {
  const clean = name.replace(/\.pdf$/i, '') || 'Document';
  return `${clean}-compressed.pdf`;
}

export function usePdfCompressState(currentDocument?: ActivePdfDocument | null) {
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath || null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || '');
  const [outputName, setOutputName] = useState<string>(() =>
    currentDocument?.fileName ? buildDefaultCompressedName(currentDocument.fileName) : ''
  );
  const [preset, setPreset] = useState<PdfCompressionPreset>('balanced');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [result, setResult] = useState<PdfCompressResultState | null>(null);

  const applyLoadedDocument = useCallback((bytes: Uint8Array, name: string, path: string | null) => {
    setFilePath(path);
    setFileName(name);
    setFileData(bytes);
    setOutputName(buildDefaultCompressedName(name));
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

  const handleCompress = async () => {
    if (!fileData) {
      setError('Please select a PDF document to compress.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      if (!window.solsticeAPI?.pdfCompress) return;
      const cleanOut = outputName.trim() || buildDefaultCompressedName(fileName || 'Document.pdf');
      const finalOut = cleanOut.toLowerCase().endsWith('.pdf') ? cleanOut : `${cleanOut}.pdf`;

      const res = await window.solsticeAPI.pdfCompress({
        filePath: filePath || undefined,
        fileData: !filePath ? fileData : undefined,
        preset,
        defaultName: finalOut,
      });

      if (res.success && res.filePath) {
        setResult({
          filePath: res.filePath,
          fileName: res.fileName || finalOut,
          originalSize: res.originalSize ?? fileData.byteLength,
          compressedSize: res.compressedSize ?? fileData.byteLength,
          pageCount: res.pageCount,
          alreadyOptimal: res.alreadyOptimal,
        });
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compress PDF.');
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
    setError(null);
  };

  return {
    filePath,
    fileData,
    fileName,
    outputName,
    setOutputName,
    preset,
    setPreset,
    isProcessing,
    error,
    isDragOver,
    setIsDragOver,
    result,
    handleSelectFile,
    handleDropFiles,
    handlePickRecent,
    handleCompress,
    handleReset,
  };
}
