import React, { useCallback, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  FileText,
  FolderOpen,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { ActivePdfDocument } from '../PdfContainer';
import { PdfPageThumb } from '../home/PdfPageThumb';
import type { RecentPdfItem } from '../home/PdfRecentStorage';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import {
  convertPdfToDocs,
  openConvertedDocInDocs,
  type PdfToDocsResult,
} from '@/lib/pdf/pdfToDocsService';

interface PdfToDocsToolProps {
  onClose: () => void;
  currentDocument?: ActivePdfDocument | null;
}

/** Offline structured PDF -> Solstice Docs converter for full word-processor reflow & re-export to PDF. */
export const PdfToDocsTool: React.FC<PdfToDocsToolProps> = ({
  onClose,
  currentDocument,
}) => {
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath ?? null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data ?? null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName ?? '');
  const [docTitle, setDocTitle] = useState<string>(
    (currentDocument?.fileName ?? '').replace(/\.pdf$/i, '')
  );
  const [isDragOver, setIsDragOver] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [isOpeningDocs, setIsOpeningDocs] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfToDocsResult | null>(null);

  const loadSelected = useCallback((path: string | null, bytes: Uint8Array, name: string) => {
    setFilePath(path);
    setFileData(bytes);
    setFileName(name);
    setDocTitle(name.replace(/\.pdf$/i, '') || 'Converted PDF');
    setResult(null);
    setError(null);
  }, []);

  const loadFromPath = useCallback(
    async (targetPath: string, fallbackName?: string) => {
      if (!window.solsticeAPI?.pdfReadFile) return;
      const res = await window.solsticeAPI.pdfReadFile(targetPath).catch(() => null);
      if (res?.success && res.data) {
        const name = fallbackName || targetPath.split(/[/\\]/).pop() || 'Document.pdf';
        loadSelected(targetPath, new Uint8Array(res.data), name);
      } else {
        setError(res?.error || 'Could not load that PDF.');
      }
    },
    [loadSelected]
  );

  useTauriFileDrop({
    enabled: !fileData && !result,
    onDropPaths: (paths) => {
      const pdfPath = paths.find((p) => p.toLowerCase().endsWith('.pdf'));
      if (pdfPath) void loadFromPath(pdfPath);
    },
    onDragChange: setIsDragOver,
  });

  const handleSelectFile = async () => {
    if (!window.solsticeAPI?.pdfSelectFiles) return;
    const res = await window.solsticeAPI.pdfSelectFiles({
      multiple: false,
      title: 'Select PDF Document',
    });
    if (!res.canceled && res.files.length > 0) {
      await loadFromPath(res.files[0].filePath, res.files[0].fileName);
    }
  };

  const handleDropFiles = async (files: FileList) => {
    const first = Array.from(files).find((f) => f.name.toLowerCase().endsWith('.pdf'));
    if (!first) {
      setError('Please drop a PDF file.');
      return;
    }
    const bytes = new Uint8Array(await first.arrayBuffer());
    loadSelected(null, bytes, first.name);
  };

  const handlePickRecent = async (item: RecentPdfItem) => {
    const name = item.title.toLowerCase().endsWith('.pdf') ? item.title : `${item.title}.pdf`;
    await loadFromPath(item.filePath, name);
  };

  const handleConvert = async (openImmediately: boolean) => {
    if (!fileData) return;
    setIsConverting(true);
    setError(null);
    try {
      const res = await convertPdfToDocs(fileData, docTitle.trim() || fileName || 'Converted PDF');
      if (!res.success || !res.filePath) {
        setError(res.error || 'Could not convert this PDF to Docs.');
        return;
      }
      setResult(res);
      if (openImmediately) {
        setIsOpeningDocs(true);
        try {
          await openConvertedDocInDocs(res.filePath);
        } finally {
          setIsOpeningDocs(false);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF-to-Docs conversion failed.');
    } finally {
      setIsConverting(false);
    }
  };

  const handleOpenDocs = async () => {
    if (!result?.filePath) return;
    setIsOpeningDocs(true);
    try {
      await openConvertedDocInDocs(result.filePath);
    } finally {
      setIsOpeningDocs(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="PDF to Docs"
        fileName={fileData && !result ? fileName : undefined}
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

      {result?.filePath ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_14px_34px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.44)] p-6 text-center">
            <div className="w-11 h-11 rounded-2xl bg-[#f6f8fb] dark:bg-[#2e2e34] mx-auto flex items-center justify-center text-on-surface mb-3.5">
              <Check className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-on-surface">Ready in Solstice Docs</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Converted {result.pageCount || 1} {(result.pageCount || 1) === 1 ? 'page' : 'pages'} ({result.blockCount || 0} blocks
              {result.imageCount ? `, ${result.imageCount} figures` : ''}) into a flowing document.
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">
              Edit freely in Docs, then use Export → PDF Document whenever you want a fresh PDF back.
            </p>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={isOpeningDocs}
                onClick={handleOpenDocs}
                className="h-9 w-full rounded-xl text-xs font-medium bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
              >
                {isOpeningDocs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                <span>Open in Solstice Docs</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => result.filePath && window.solsticeAPI?.revealInFolder?.(result.filePath)}
                  className="h-9 rounded-xl text-xs font-medium bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-200/70 dark:hover:bg-[#383842] text-on-surface inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Show in Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setResult(null); setFileData(null); setFilePath(null); }}
                  className="h-9 rounded-xl text-xs font-medium bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-200/70 dark:hover:bg-[#383842] text-on-surface inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                  <span>Convert Another</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : !fileData ? (
        <PdfToolDropzone
          title="Convert a PDF into an editable Doc"
          description="Rebuild headings, flowing paragraphs, lists, and figures offline inside Solstice Docs for full rewriting."
          buttonLabel="Select PDF"
          isDragOver={isDragOver}
          error={error}
          onSelectFile={handleSelectFile}
          onDropFiles={handleDropFiles}
          onDragChange={setIsDragOver}
          onPickRecent={handlePickRecent}
        />
      ) : (
        <div className="flex-1 flex flex-col items-center px-6 sm:px-10 pt-8 pb-12 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl bg-surface-container-lowest dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04),0_14px_34px_-14px_rgba(15,23,42,0.10)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.44)] overflow-hidden">
            <div className="flex items-center gap-4 p-5 border-b border-slate-900/[0.05] dark:border-white/[0.06] bg-[#fcf7f9]/55 dark:bg-[#2b2126]">
              <div className="w-16 h-20 rounded-xl overflow-hidden shrink-0 border border-slate-900/[0.06] dark:border-transparent">
                <PdfPageThumb
                  filePath={filePath || ''}
                  fileName={fileName}
                  lastModified={fileData.byteLength}
                  variant="card"
                />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold text-on-surface truncate" title={fileName}>
                  {fileName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Preserves headings, paragraphs, bold/italic styles, lists, and embedded figures as a new Solstice Doc without modifying your original PDF.
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Document Title in Solstice Docs
                </label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs font-medium text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
                  placeholder="Converted PDF"
                />
              </div>

              {error && (
                <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/35 px-3 py-2 rounded-xl">
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={isConverting}
                onClick={() => void handleConvert(true)}
                className="h-10 w-full rounded-xl text-xs font-medium bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] inline-flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.985] disabled:opacity-60"
              >
                {isConverting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Converting PDF to Docs...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4" />
                    <span>Convert & Open in Docs</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
