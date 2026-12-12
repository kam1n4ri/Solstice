import { useState, useEffect, useCallback, useRef } from 'react';
import { ActivePdfDocument } from '../../PdfContainer';
import { PDFDocumentProxy, pdfjsLib } from '../../pdfjsSetup';
import { RenderedPageImage } from './PdfConvertTypes';
import { RecentPdfItem } from '../../home/PdfRecentStorage';
import { buildScaledImageThumbnail, yieldToMainThread } from './pdfImagePreviewHelper';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';

function revokeThumbUrls(items: RenderedPageImage[] | null): void {
  items?.forEach((img) => {
    if (img.thumbUrl) URL.revokeObjectURL(img.thumbUrl);
  });
}

async function canvasToDataUrlAsync(
  canvas: HTMLCanvasElement,
  mimeType: string
): Promise<string> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mimeType, 0.94)
  );
  if (!blob) return canvas.toDataURL(mimeType, 0.94);
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to encode image'));
    reader.readAsDataURL(blob);
  });
}

export function usePdfToImages(currentDocument?: ActivePdfDocument | null) {
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || 'Document.pdf');
  const [docProxy, setDocProxy] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);

  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [scaleFactor, setScaleFactor] = useState<number>(2.0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const [renderedImages, setRenderedImages] = useState<RenderedPageImage[] | null>(null);
  const [savedFolder, setSavedFolder] = useState<string | null>(null);

  const cancelConvertRef = useRef(false);
  const renderedRef = useRef<RenderedPageImage[] | null>(null);
  renderedRef.current = renderedImages;

  useEffect(() => {
    return () => {
      revokeThumbUrls(renderedRef.current);
    };
  }, []);

  useEffect(() => {
    if (!fileData) {
      setDocProxy(null);
      setTotalPages(0);
      setSelectedPages([]);
      return;
    }
    let isCancelled = false;
    let loadedPdf: PDFDocumentProxy | null = null;
    pdfjsLib
      .getDocument({ data: fileData.slice() })
      .promise.then((pdf) => {
        if (isCancelled) {
          pdf.destroy().catch(() => {});
          return;
        }
        loadedPdf = pdf;
        setDocProxy(pdf);
        setTotalPages(pdf.numPages);
        setSelectedPages(Array.from({ length: pdf.numPages }, (_, i) => i + 1));
      })
      .catch(() => {
        if (!isCancelled) {
          setDocProxy(null);
          setTotalPages(0);
          setSelectedPages([]);
        }
      });
    return () => {
      isCancelled = true;
      loadedPdf?.destroy?.().catch(() => {});
    };
  }, [fileData]);

  const loadFromPath = useCallback(async (targetPath: string, fallbackName?: string) => {
    if (!window.solsticeAPI?.pdfReadFile) return;
    const readRes = await window.solsticeAPI.pdfReadFile(targetPath).catch(() => null);
    if (readRes?.success && readRes.data) {
      revokeThumbUrls(renderedRef.current);
      setFileName(fallbackName || targetPath.split(/[/\\]/).pop() || 'Document.pdf');
      setFileData(new Uint8Array(readRes.data));
      setRenderedImages(null);
      setSavedFolder(null);
      setError(null);
    } else {
      setError(readRes?.error || 'Could not read selected PDF file.');
    }
  }, []);

  const handleSelectPdf = async () => {
    try {
      if (!window.solsticeAPI?.pdfSelectFiles) return;
      const res = await window.solsticeAPI.pdfSelectFiles({
        multiple: false,
        title: 'Select PDF to Export as Images',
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
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please drop a valid PDF file.');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      revokeThumbUrls(renderedRef.current);
      setFileName(file.name);
      setFileData(new Uint8Array(buffer));
      setRenderedImages(null);
      setSavedFolder(null);
      setError(null);
    } catch {
      setError('Failed to load dropped PDF file.');
    }
  };

  const handlePickRecent = async (item: RecentPdfItem) => {
    await loadFromPath(item.filePath, `${item.title.replace(/\.pdf$/i, '')}.pdf`);
  };

  useTauriFileDrop({
    enabled: !fileData && !renderedImages,
    onDropPaths: (paths) => {
      const pdfPath = paths.find((p) => p.toLowerCase().endsWith('.pdf'));
      if (pdfPath) void loadFromPath(pdfPath);
    },
    onDragChange: setIsDragOver,
  });

  const handleTogglePage = (pageNumber: number) => {
    setSelectedPages((prev) =>
      prev.includes(pageNumber)
        ? prev.filter((p) => p !== pageNumber)
        : [...prev, pageNumber].sort((a, b) => a - b)
    );
  };

  const handleConvert = async () => {
    if (!fileData || !docProxy || selectedPages.length === 0) {
      setError('Select at least 1 page to export.');
      return;
    }
    cancelConvertRef.current = false;
    setIsProcessing(true);
    setError(null);

    const results: RenderedPageImage[] = [];
    const pagesToRender = [...selectedPages].sort((a, b) => a - b);
    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    const baseName = fileName.replace(/\.pdf$/i, '');

    try {
      for (let idx = 0; idx < pagesToRender.length; idx++) {
        if (cancelConvertRef.current) {
          revokeThumbUrls(results);
          return;
        }
        const pageNum = pagesToRender[idx];
        setProgressMsg(`Page ${idx + 1} / ${pagesToRender.length}`);
        await yieldToMainThread();

        const page = await docProxy.getPage(pageNum);
        const viewport = page.getViewport({ scale: scaleFactor });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d', { alpha: format !== 'jpeg' });

        if (ctx) {
          if (format === 'jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          await page.render({ canvasContext: ctx, viewport }).promise;
          const dataUrl = await canvasToDataUrlAsync(canvas, mimeType);
          const thumbBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', 0.8)
          );
          const thumbUrl = thumbBlob ? await buildScaledImageThumbnail(thumbBlob) : undefined;

          results.push({
            pageNumber: pageNum,
            dataUrl,
            thumbUrl,
            fileName: `${baseName}_page_${pageNum}.${ext}`,
          });
        }
        page.cleanup();
        await yieldToMainThread();
      }

      if (!cancelConvertRef.current) {
        revokeThumbUrls(renderedRef.current);
        setRenderedImages(results);
      }
    } catch (err) {
      revokeThumbUrls(results);
      setError(err instanceof Error ? err.message : 'Failed to convert PDF pages to images.');
    } finally {
      setIsProcessing(false);
      setProgressMsg('');
    }
  };

  const handleSaveAllToFolder = async () => {
    if (!renderedImages || !window.solsticeAPI?.pdfExportImages) return;
    setIsProcessing(true);
    setError(null);
    try {
      const res = await window.solsticeAPI.pdfExportImages({
        images: renderedImages.map((img) => ({ pageNumber: img.pageNumber, dataUrl: img.dataUrl })),
        baseName: fileName.replace(/\.pdf$/i, ''),
      });
      if (res.success && res.outputDir) {
        setSavedFolder(res.outputDir);
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save images to folder.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownloadSingle = async (img: RenderedPageImage) => {
    if (window.solsticeAPI?.pdfExportImages) {
      try {
        const res = await window.solsticeAPI.pdfExportImages({
          images: [{ pageNumber: img.pageNumber, dataUrl: img.dataUrl }],
          baseName: fileName.replace(/\.pdf$/i, '') || 'page',
        });
        if (res.success && res.outputDir) {
          setSavedFolder(res.outputDir);
        } else if (!res.canceled && res.error) {
          setError(res.error);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save image.');
      }
      return;
    }
    const link = document.createElement('a');
    link.href = img.dataUrl;
    link.download = img.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetResults = () => {
    revokeThumbUrls(renderedRef.current);
    setRenderedImages(null);
    setSavedFolder(null);
    setFileData(null);
    setFileName('');
    setTotalPages(0);
    setSelectedPages([]);
    if (docProxy) {
      docProxy.destroy?.().catch(() => {});
      setDocProxy(null);
    }
  };

  return {
    fileData, fileName, docProxy, totalPages, selectedPages, setSelectedPages,
    format, setFormat, scaleFactor, setScaleFactor, isProcessing, progressMsg,
    error, isDragOver, setIsDragOver, renderedImages, savedFolder,
    handleSelectPdf, handleDropFiles, handlePickRecent, handleTogglePage,
    handleConvert, handleSaveAllToFolder, handleDownloadSingle, resetResults,
    cancelConvert: () => { cancelConvertRef.current = true; },
  };
}
