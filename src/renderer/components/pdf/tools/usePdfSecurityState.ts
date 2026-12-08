import { useState, useCallback } from 'react';
import { ActivePdfDocument } from '../PdfContainer';
import { RecentPdfItem } from '../home/PdfRecentStorage';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';

export interface PdfSecurityResultState {
  mode: 'protect' | 'unlock';
  msg: string;
  filePath: string;
  fileName: string;
  fileSize?: number;
  data?: Uint8Array;
}

/** Fast check for /Encrypt in PDF trailer bytes so locked PDFs default to Unlock. */
function detectEncryptedPdfTrailer(bytes: Uint8Array): boolean {
  try {
    const tail = bytes.subarray(Math.max(0, bytes.length - 65536));
    const text = new TextDecoder('latin1').decode(tail);
    return text.includes('/Encrypt');
  } catch {
    return false;
  }
}

export function usePdfSecurityState(currentDocument?: ActivePdfDocument | null) {
  const [tab, setTab] = useState<'protect' | 'unlock'>(() =>
    currentDocument?.data && detectEncryptedPdfTrailer(currentDocument.data) ? 'unlock' : 'protect'
  );
  const [filePath, setFilePath] = useState<string | null>(currentDocument?.filePath || null);
  const [fileData, setFileData] = useState<Uint8Array | null>(currentDocument?.data || null);
  const [fileName, setFileName] = useState<string>(currentDocument?.fileName || '');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(true);

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [result, setResult] = useState<PdfSecurityResultState | null>(null);

  const applyLoadedDocument = useCallback((bytes: Uint8Array, name: string, path: string | null) => {
    setFilePath(path);
    setFileName(name);
    setFileData(bytes);
    setTab(detectEncryptedPdfTrailer(bytes) ? 'unlock' : 'protect');
    setResult(null);
    setError(null);
    setPassword('');
    setConfirmPassword('');
    setUnlockPassword('');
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

  const handleProtect = async () => {
    if (!fileData) {
      setError('Please select a PDF document to protect.');
      return;
    }
    if (!password || password.length < 4) {
      setError('Please enter a password with at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      if (!window.solsticeAPI?.pdfProtect) return;
      const res = await window.solsticeAPI.pdfProtect({
        filePath: filePath || undefined,
        fileData: !filePath ? fileData : undefined,
        password,
        allowPrint,
        allowCopy,
        defaultName: `Protected_${fileName || 'document.pdf'}`,
      });

      if (res.success && res.filePath) {
        setResult({
          mode: 'protect',
          msg: 'Encrypted with AES-256 protection. Anyone opening this file will need your password.',
          filePath: res.filePath,
          fileName: res.fileName || `Protected_${fileName || 'document.pdf'}`,
          fileSize: res.fileSize,
        });
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to encrypt document.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUnlock = async () => {
    if (!fileData) {
      setError('Please select an encrypted PDF document to unlock.');
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      if (!window.solsticeAPI?.pdfUnlock) return;
      const res = await window.solsticeAPI.pdfUnlock({
        filePath: filePath || undefined,
        fileData: !filePath ? fileData : undefined,
        password: unlockPassword || undefined,
        defaultName: `Unlocked_${fileName || 'document.pdf'}`,
      });

      if (res.success && res.filePath) {
        const cleanData = res.data ? new Uint8Array(res.data) : undefined;
        setResult({
          mode: 'unlock',
          msg: 'Password and permission restrictions removed into an unlocked copy.',
          filePath: res.filePath,
          fileName: res.fileName || `Unlocked_${fileName || 'document.pdf'}`,
          fileSize: res.fileSize ?? cleanData?.byteLength,
          data: cleanData,
        });
      } else if (!res.canceled && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to unlock document.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setFileData(null);
    setFileName('');
    setFilePath(null);
    setPassword('');
    setConfirmPassword('');
    setUnlockPassword('');
    setError(null);
  };

  return {
    tab, setTab,
    filePath, fileData, fileName,
    password, setPassword,
    confirmPassword, setConfirmPassword,
    unlockPassword, setUnlockPassword,
    showPassword, setShowPassword,
    allowPrint, setAllowPrint,
    allowCopy, setAllowCopy,
    isProcessing, error, setError,
    isDragOver, setIsDragOver,
    result,
    handleSelectFile,
    handleDropFiles,
    handlePickRecent,
    handleProtect,
    handleUnlock,
    handleReset,
  };
}
