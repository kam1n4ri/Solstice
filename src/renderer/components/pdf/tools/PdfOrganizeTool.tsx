import React, { useState, useCallback } from 'react';
import { FolderOpen } from 'lucide-react';
import { ActivePdfDocument } from '../PdfContainer';
import { PdfOrganizeView } from '../organize/PdfOrganizeView';
import { PdfToolHeader } from './shared/PdfToolHeader';
import { PdfToolDropzone } from './shared/PdfToolDropzone';
import { RecentPdfItem } from '../home/PdfRecentStorage';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';

interface PdfOrganizeToolProps {
  onClose: () => void;
  onOpenDocument: (filePath: string, data: Uint8Array, fileName: string) => void;
  currentDocument?: ActivePdfDocument | null;
}

/** Standalone Organize Pages tool with matte blush file picker, recent PDFs, and visual page desk. */
export const PdfOrganizeTool: React.FC<PdfOrganizeToolProps> = ({
  onClose,
  onOpenDocument,
  currentDocument,
}) => {
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath || null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || '');
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const loadFromPath = useCallback(async (targetPath: string, fallbackName?: string) => {
    if (!window.solsticeAPI?.pdfReadFile) return;
    const readRes = await window.solsticeAPI.pdfReadFile(targetPath);
    if (readRes?.success && readRes.data) {
      setFilePath(targetPath);
      setFileName(fallbackName || targetPath.split(/[/\\]/).pop() || 'Document.pdf');
      setFileData(new Uint8Array(readRes.data));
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
        title: 'Select PDF to Organize',
      });
      if (!res.canceled && res.files.length > 0) {
        await loadFromPath(res.files[0].filePath, res.files[0].fileName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open file.');
    }
  };

  const handleDropFiles = async (files: FileList) => {
    const file = files[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please drop a valid PDF file.');
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      setFileData(new Uint8Array(buffer));
      setFileName(file.name);
      setFilePath(null);
      setError(null);
    } catch {
      setError('Failed to read dropped PDF file.');
    }
  };

  const handleDropPaths = useCallback(
    async (paths: string[]) => {
      const pdfPath = paths.find((p) => p.toLowerCase().endsWith('.pdf'));
      if (pdfPath) await loadFromPath(pdfPath);
    },
    [loadFromPath]
  );

  const handlePickRecent = async (item: RecentPdfItem) => {
    const display = `${item.title.replace(/\.pdf$/i, '')}.pdf`;
    await loadFromPath(item.filePath, display);
  };

  useTauriFileDrop({
    enabled: !fileData,
    onDropPaths: handleDropPaths,
    onDragChange: setIsDragOver,
  });

  return (
    <div className="fixed inset-0 z-50 bg-[#f6f8fb] dark:bg-[#1b1b1e] flex flex-col font-sans select-none animate-in fade-in duration-150 overflow-hidden">
      <PdfToolHeader
        title="Organize Pages"
        fileName={fileName}
        onClose={onClose}
        rightAction={
          fileData ? (
            <button
              type="button"
              onClick={handleSelectFile}
              className="h-8 px-3 rounded-xl bg-surface-container-lowest dark:bg-[#2e2e34] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-none hover:bg-[#f6f8fb] dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
              <span>Change PDF</span>
            </button>
          ) : undefined
        }
      />

      {!fileData ? (
        <PdfToolDropzone
          title="Select a PDF to organize"
          description="Reorder pages visually, rotate 90°, duplicate, or remove pages offline."
          buttonLabel="Select PDF"
          isDragOver={isDragOver}
          error={error}
          onSelectFile={handleSelectFile}
          onDropFiles={handleDropFiles}
          onDragChange={setIsDragOver}
          onPickRecent={handlePickRecent}
        />
      ) : (
        <PdfOrganizeView
          initialFilePath={filePath}
          initialFileName={fileName}
          initialData={fileData}
          saveAsCopy={true}
          onSuccess={(outPath, outData, outName) => {
            onOpenDocument(outPath, outData, outName);
          }}
          onCancel={onClose}
        />
      )}
    </div>
  );
};
