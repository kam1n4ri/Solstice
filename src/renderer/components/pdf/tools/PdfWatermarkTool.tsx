import React, { useState, useEffect, useCallback } from 'react';
import { FolderOpen } from 'lucide-react';
import { ActivePdfDocument } from '../PdfContainer';
import { pdfjsLib, PDFDocumentProxy } from '../pdfjsSetup';
import { WatermarkOptions, WatermarkResultData } from './watermark/PdfWatermarkTypes';
import { PdfWatermarkPreview } from './watermark/PdfWatermarkPreview';
import { PdfWatermarkInspector } from './watermark/PdfWatermarkInspector';
import { PdfWatermarkResultView } from './watermark/PdfWatermarkResultView';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';
import { RecentPdfItem } from '../home/PdfRecentStorage';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';

interface PdfWatermarkToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

/** Standalone offline Watermark PDF workspace with interactive preview and monochrome inspector. */
export const PdfWatermarkTool: React.FC<PdfWatermarkToolProps> = ({
  onClose,
  onOpenDocument,
  currentDocument,
}) => {
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath || null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || 'Document.pdf');
  const [totalPages, setTotalPages] = useState<number>(0);
  const [docProxy, setDocProxy] = useState<PDFDocumentProxy | null>(null);

  const [options, setOptions] = useState<WatermarkOptions>({
    type: 'text',
    text: 'CONFIDENTIAL',
    fontSize: 48,
    opacity: 0.22,
    rotation: 45,
    colorHex: '#64748b',
    imageScale: 0.35,
    xPercent: 50,
    yPercent: 50,
    pagesScope: 'all',
    customPages: '',
  });

  const [outputName, setOutputName] = useState<string>(
    `Watermarked_${currentDocument?.fileName || 'Document.pdf'}`
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WatermarkResultData | null>(null);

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
        console.warn('[Watermark] Failed to parse document proxy:', err);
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
      setOutputName(`Watermarked_${name}`);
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
        title: 'Select PDF to Watermark',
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
      setOutputName(`Watermarked_${file.name}`);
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

  const handleApplyWatermark = async () => {
    if (!fileData) {
      setError('Please select a PDF document to watermark.');
      return;
    }
    setIsProcessing(true);
    setError(null);

    try {
      if (!window.solsticeAPI?.pdfWatermark) return;
      const cleanName = outputName.trim().endsWith('.pdf')
        ? outputName.trim()
        : `${outputName.trim() || 'Watermarked_Document'}.pdf`;

      const res = await window.solsticeAPI.pdfWatermark({
        filePath: filePath || undefined,
        fileData: !filePath ? Array.from(fileData) : undefined,
        type: options.type,
        text: options.type === 'text' ? options.text : undefined,
        fontSize: options.fontSize,
        opacity: options.opacity,
        rotation: options.rotation,
        colorHex: options.colorHex,
        imagePath: options.imagePath,
        imageData: !options.imagePath && options.imageData ? Array.from(options.imageData) : undefined,
        imageScale: options.imageScale,
        xPercent: options.xPercent,
        yPercent: options.yPercent,
        pagesScope: options.pagesScope,
        customPages: options.customPages,
        defaultName: cleanName,
      });

      if (res.success && res.filePath && res.data) {
        setResult({
          filePath: res.filePath,
          fileName: res.fileName || cleanName,
          pageCount: res.pageCount || totalPages,
          fileSize: res.data.length,
          data: new Uint8Array(res.data),
        });
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Watermarking failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="Watermark PDF"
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
        <PdfWatermarkResultView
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
          title="Select a PDF to watermark"
          description="Stamp crisp text or graphic watermarks across every page or chosen pages."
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
          <PdfWatermarkPreview
            docProxy={docProxy}
            totalPages={totalPages}
            options={options}
            onChangePosition={(x, y) =>
              setOptions((prev) => ({ ...prev, xPercent: x, yPercent: y }))
            }
          />

          <PdfWatermarkInspector
            options={options}
            onChangeOptions={setOptions}
            totalPages={totalPages}
            outputName={outputName}
            setOutputName={setOutputName}
            error={error}
            isProcessing={isProcessing}
            canApply={
              options.type === 'text'
                ? Boolean(options.text.trim())
                : Boolean(options.imageDataUrl || options.imagePath)
            }
            onApplyWatermark={handleApplyWatermark}
          />
        </div>
      )}
    </div>
  );
};
