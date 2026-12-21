import React, { useState, useEffect, useCallback } from 'react';
import { FolderOpen } from 'lucide-react';
import { ActivePdfDocument } from '../PdfContainer';
import { pdfjsLib, PDFDocumentProxy } from '../pdfjsSetup';
import { PageNumberOptions, PageNumberResultData } from './page-numbers/PdfPageNumberTypes';
import { PdfPageNumberPreview } from './page-numbers/PdfPageNumberPreview';
import { PdfPageNumberInspector } from './page-numbers/PdfPageNumberInspector';
import { PdfPageNumberResultView } from './page-numbers/PdfPageNumberResultView';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';
import { RecentPdfItem } from '../home/PdfRecentStorage';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';

interface PdfPageNumberToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

/** Standalone offline Page Numbers tool with live preview and monochrome inspector. */
export const PdfPageNumberTool: React.FC<PdfPageNumberToolProps> = ({
  onClose,
  onOpenDocument,
  currentDocument,
}) => {
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath || null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || 'Document.pdf');
  const [totalPages, setTotalPages] = useState<number>(0);
  const [docProxy, setDocProxy] = useState<PDFDocumentProxy | null>(null);

  const [options, setOptions] = useState<PageNumberOptions>({
    position: 'bottom-center',
    format: 'Page {n} of {total}',
    startOffset: 0,
    firstNumber: 1,
    fontSize: 10,
    margin: 28,
    fontFamily: 'helvetica',
    colorHex: '#334155',
    pagesScope: 'all',
    customPages: '',
  });

  const [outputName, setOutputName] = useState<string>(
    `Numbered_${currentDocument?.fileName || 'Document.pdf'}`
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PageNumberResultData | null>(null);

  useEffect(() => {
    if (!fileData) {
      setDocProxy(null);
      setTotalPages(0);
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
        setTotalPages(proxy.numPages);
      })
      .catch((err) => {
        console.warn('[PageNumber] Failed to parse document proxy:', err);
      });
    return () => {
      isCancelled = true;
      loadedProxy?.destroy?.().catch(() => {});
    };
  }, [fileData]);

  const loadFromPath = useCallback(async (targetPath: string, fallbackName?: string) => {
    if (!window.solsticeAPI?.pdfReadFile) return;
    const readRes = await window.solsticeAPI.pdfReadFile(targetPath).catch(() => null);
    if (readRes?.success && readRes.data) {
      const name = fallbackName || targetPath.split(/[/\\]/).pop() || 'Document.pdf';
      setFilePath(targetPath);
      setFileName(name);
      setOutputName(`Numbered_${name}`);
      setFileData(new Uint8Array(readRes.data));
      setResult(null);
      setError(null);
    } else {
      setError(readRes?.error || 'Could not read selected PDF.');
    }
  }, []);

  const handleSelectFile = async () => {
    try {
      if (!window.solsticeAPI?.pdfSelectFiles) return;
      const res = await window.solsticeAPI.pdfSelectFiles({
        multiple: false,
        title: 'Select PDF to Number',
      });
      if (!res.canceled && res.files.length > 0) {
        await loadFromPath(res.files[0].filePath, res.files[0].fileName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to select file');
    }
  };

  const handleDropFiles = async (droppedFiles: FileList) => {
    const file = droppedFiles[0];
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please drop a valid PDF file.');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const droppedPath = 'path' in file && typeof file.path === 'string' ? file.path : null;
      setFilePath(droppedPath);
      setFileName(file.name);
      setOutputName(`Numbered_${file.name}`);
      setFileData(new Uint8Array(buffer));
      setResult(null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dropped file');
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

  const handleApplyPageNumbers = async () => {
    if (!fileData) {
      setError('Please select a PDF document to number.');
      return;
    }
    setIsProcessing(true);
    setError(null);

    try {
      if (!window.solsticeAPI?.pdfPageNumbers) return;
      const cleanName = outputName.trim().endsWith('.pdf')
        ? outputName.trim()
        : `${outputName.trim() || 'Numbered_Document'}.pdf`;

      const res = await window.solsticeAPI.pdfPageNumbers({
        filePath: filePath || undefined,
        fileData: !filePath ? Array.from(fileData) : undefined,
        position: options.position,
        format: options.format,
        startOffset: options.startOffset,
        firstNumber: options.firstNumber,
        fontSize: options.fontSize,
        margin: options.margin,
        colorHex: options.colorHex,
        fontFamily: options.fontFamily,
        pagesScope: options.pagesScope,
        customPages: options.customPages,
        defaultName: cleanName,
      });

      if (res.success && res.filePath && res.data) {
        const stampedBytes = new Uint8Array(res.data);
        setResult({
          filePath: res.filePath,
          fileName: res.fileName || cleanName,
          pageCount: res.pageCount || totalPages,
          fileSize: stampedBytes.byteLength,
          data: stampedBytes,
        });
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stamp page numbers');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="Page Numbers"
        fileName={
          fileData && !result
            ? `${fileName} (${totalPages} ${totalPages === 1 ? 'page' : 'pages'})`
            : undefined
        }
        onClose={onClose}
        rightAction={
          fileData && !result ? (
            <button
              type="button"
              onClick={handleSelectFile}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>Change PDF</span>
            </button>
          ) : undefined
        }
      />

      {result ? (
        <PdfPageNumberResultView
          result={result}
          onReset={() => {
            setResult(null);
            setFileData(null);
            setFilePath(null);
          }}
          onClose={onClose}
          onOpenDocument={onOpenDocument}
        />
      ) : !fileData ? (
        <PdfToolDropzone
          title="Select a PDF to add page numbers"
          description="Place clean page numbers across headers or footers with live preview."
          buttonLabel="Select PDF"
          isDragOver={isDragOver}
          error={error}
          onSelectFile={handleSelectFile}
          onDropFiles={handleDropFiles}
          onDragChange={setIsDragOver}
          onPickRecent={handlePickRecent}
        />
      ) : (
        <div className="flex-1 flex overflow-hidden">
          <PdfPageNumberPreview docProxy={docProxy} totalPages={totalPages} options={options} />

          <PdfPageNumberInspector
            options={options}
            onChange={setOptions}
            totalPages={totalPages}
            outputName={outputName}
            setOutputName={setOutputName}
            error={error}
            isProcessing={isProcessing}
            onApplyPageNumbers={handleApplyPageNumbers}
          />
        </div>
      )}
    </div>
  );
};
