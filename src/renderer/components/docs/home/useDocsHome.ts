import { useState, useEffect, useCallback } from 'react';
import { markdownToHtml, plainTextToHtml } from '@shared/formatConverter';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import {
  RecentDocItem,
  fetchMergedRecentDocs,
  saveRecentDoc,
  removeRecentDocAsync,
  toggleStarredDoc,
} from './DocsRecentStorage';
import { DocTemplate, DOC_TEMPLATES } from './DocsTemplatesData';
import { DocsHomeTab } from './DocsHomeSidebar';

export interface DocsOpenPayload {
  title: string;
  content: string;
  filePath?: string | null;
  format?: string;
  documentId?: string;
}

interface UseDocsHomeOptions {
  onOpenDocument: (payload: DocsOpenPayload) => void;
  initialErrorMessage?: string | null;
}

const DROP_ALLOWED_EXTS = new Set(['docx', 'md', 'html', 'htm', 'txt']);

export function useDocsHome({ onOpenDocument, initialErrorMessage }: UseDocsHomeOptions) {
  const [activeTab, setActiveTab] = useState<DocsHomeTab>('home');
  const [documents, setDocuments] = useState<RecentDocItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isPreparing, setIsPreparing] = useState(false);
  const [preparingId, setPreparingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialErrorMessage || null);
  const [deletingDoc, setDeletingDoc] = useState<RecentDocItem | null>(null);

  useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => setErrorMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage]);

  const loadDocuments = useCallback(async () => {
    try {
      const docs = await fetchMergedRecentDocs();
      setDocuments(docs);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
    window.addEventListener('focus', loadDocuments);
    return () => window.removeEventListener('focus', loadDocuments);
  }, [loadDocuments]);

  const handleSelectTemplate = useCallback(
    (template: DocTemplate) => {
      if (isPreparing) return;
      onOpenDocument({
        title: template.title,
        content: template.content,
        format: 'html',
        documentId: `template-${template.id}-${Date.now()}`,
      });
    },
    [isPreparing, onOpenDocument]
  );

  const handleOpenFilePicker = useCallback(async () => {
    if (isPreparing) return;
    if (window.solsticeAPI?.docsOpenFile) {
      setIsPreparing(true);
      setPreparingId('picker');
      try {
        const res = await window.solsticeAPI.docsOpenFile();
        if (res.canceled) return;
        if (res.success && res.content !== undefined) {
          const title = res.title || 'Untitled document';
          const docFormat = (res.format || 'html') as DocsOpenPayload['format'];
          if (res.filePath) {
            saveRecentDoc({
              title,
              filePath: res.filePath,
              format: docFormat,
              snippet: res.content.replace(/<[^>]+>/g, ' ').slice(0, 150),
              previewHtml: res.content.slice(0, 500),
            });
            loadDocuments();
          }

          onOpenDocument({
            title,
            content: res.content || '',
            filePath: res.filePath || null,
            format: docFormat,
          });
        } else if (res.error) {
          setErrorMessage(`Failed to open document: ${res.error}`);
        }
      } finally {
        setIsPreparing(false);
        setPreparingId(null);
      }
    }
  }, [isPreparing, loadDocuments, onOpenDocument]);

  const openDocFromNativePath = useCallback(
    async (nativePath: string) => {
      if (isPreparing || !window.solsticeAPI?.docsOpenFile) return;
      const ext = nativePath.split('.').pop()?.toLowerCase() || '';
      if (!DROP_ALLOWED_EXTS.has(ext)) {
        setErrorMessage('Please drop a Word (.docx), Markdown (.md), HTML, or text (.txt) file.');
        return;
      }

      setIsPreparing(true);
      setPreparingId('drop');
      try {
        const res = await window.solsticeAPI.docsOpenFile(nativePath);
        if (res.success && res.content !== undefined) {
          const fileName = nativePath.split(/[/\\]/).pop() || 'Untitled document';
          const title = res.title || fileName.replace(/\.[^/.]+$/, '');
          const docFormat = (res.format || (ext === 'htm' ? 'html' : ext)) as DocsOpenPayload['format'];
          if (res.filePath) {
            saveRecentDoc({
              title,
              filePath: res.filePath,
              format: docFormat,
              snippet: res.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 220),
              previewHtml: res.content.slice(0, 1000),
            });
            loadDocuments();
          }
          onOpenDocument({
            title,
            content: res.content,
            filePath: res.filePath || null,
            format: docFormat,
          });
        } else if (!res.canceled && res.error) {
          setErrorMessage(`Failed to open document: ${res.error}`);
        }
      } catch (err) {
        setErrorMessage(
          `Failed to open dropped document: ${err instanceof Error ? err.message : String(err)}`
        );
      } finally {
        setIsPreparing(false);
        setPreparingId(null);
      }
    },
    [isPreparing, loadDocuments, onOpenDocument]
  );

  useTauriFileDrop({
    enabled: activeTab === 'home',
    onDropPaths: (paths) => {
      const supported = paths.find((p) => {
        const ext = p.split('.').pop()?.toLowerCase() || '';
        return DROP_ALLOWED_EXTS.has(ext);
      });
      if (supported) {
        void openDocFromNativePath(supported);
      } else if (paths.length > 0) {
        setErrorMessage('Please drop a Word (.docx), Markdown (.md), HTML, or text (.txt) file.');
      }
    },
  });

  const handleDropFiles = useCallback(
    async (files: FileList) => {
      if (isPreparing || !files.length) return;
      const file = files[0];
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!DROP_ALLOWED_EXTS.has(ext)) {
        setErrorMessage('Please drop a Word (.docx), Markdown (.md), HTML, or text (.txt) file.');
        return;
      }

      setIsPreparing(true);
      setPreparingId('drop');
      try {
        const nativePath = (file as File & { path?: string }).path;
        if (nativePath && window.solsticeAPI?.docsOpenFile) {
          const res = await window.solsticeAPI.docsOpenFile(nativePath);
          if (res.success && res.content !== undefined) {
            onOpenDocument({
              title: res.title || file.name.replace(/\.[^/.]+$/, ''),
              content: res.content,
              filePath: res.filePath || null,
              format: res.format || ext,
            });
            return;
          }
          if (res.error) {
            setErrorMessage(`Failed to open document: ${res.error}`);
            return;
          }
        }

        const title = file.name.replace(/\.[^/.]+$/, '') || 'Untitled document';
        let htmlContent = '<p></p>';
        if (ext === 'docx') {
          const buffer = await file.arrayBuffer();
          const mammoth = await import('mammoth');
          const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
          htmlContent = result.value?.trim() || '<p></p>';
        } else {
          const raw = await file.text();
          if (ext === 'md') htmlContent = markdownToHtml(raw);
          else if (ext === 'txt') htmlContent = plainTextToHtml(raw);
          else htmlContent = raw;
        }

        onOpenDocument({
          title,
          content: htmlContent,
          filePath: null,
          format: ext === 'htm' ? 'html' : ext,
        });
      } catch (err) {
        setErrorMessage(
          `Failed to read "${file.name}": ${err instanceof Error ? err.message : String(err)}`
        );
      } finally {
        setIsPreparing(false);
        setPreparingId(null);
      }
    },
    [isPreparing, onOpenDocument]
  );

  const handleOpenRecent = useCallback(
    async (doc: RecentDocItem) => {
      if (isPreparing) return;
      setIsPreparing(true);
      setPreparingId(doc.id);

      try {
        if (doc.filePath && window.solsticeAPI?.docsOpenFile) {
          const res = await window.solsticeAPI.docsOpenFile(doc.filePath);
          if (res.success && res.content !== undefined) {
            onOpenDocument({
              title: res.title || doc.title,
              content: res.content || '',
              filePath: res.filePath || doc.filePath,
              format: res.format || doc.format,
            });
            return;
          }

          const reason = res.error || 'The file may have been moved, renamed, or deleted.';
          setErrorMessage(`Unable to open "${doc.title}": ${reason}`);
          await removeRecentDocAsync(doc.id, false, doc.filePath);
          loadDocuments();
          return;
        }

        if (!window.solsticeAPI?.docsOpenFile) {
          onOpenDocument({
            title: doc.title,
            content: doc.previewHtml || `<p>${doc.snippet || ''}</p>`,
            filePath: null,
            format: doc.format,
          });
        }
      } finally {
        setIsPreparing(false);
        setPreparingId(null);
      }
    },
    [isPreparing, loadDocuments, onOpenDocument]
  );

  const handleToggleStar = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = toggleStarredDoc(id);
    setDocuments(updated);
  }, []);

  const handleRevealFolder = useCallback((filePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    window.solsticeAPI?.revealInFolder?.(filePath);
  }, []);

  const handlePromptRemove = useCallback((doc: RecentDocItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeletingDoc(doc);
  }, []);

  const handleConfirmRemoveFromRecents = useCallback(async (doc: RecentDocItem) => {
    setDeletingDoc(null);
    const updated = await removeRecentDocAsync(doc.id, false, doc.filePath);
    setDocuments(updated);
  }, []);

  const handleConfirmDeleteFromDisk = useCallback(async (doc: RecentDocItem) => {
    setDeletingDoc(null);
    const updated = await removeRecentDocAsync(doc.id, true, doc.filePath);
    setDocuments(updated);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrl = e.ctrlKey || e.metaKey;
      if (isCtrl && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleSelectTemplate(DOC_TEMPLATES[0]);
      } else if (isCtrl && !e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        handleOpenFilePicker();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleOpenFilePicker, handleSelectTemplate]);

  return {
    activeTab,
    setActiveTab,
    documents,
    isLoading,
    searchQuery,
    setSearchQuery,
    isPreparing,
    preparingId,
    errorMessage,
    setErrorMessage,
    deletingDoc,
    setDeletingDoc,
    handleSelectTemplate,
    handleOpenFilePicker,
    handleDropFiles,
    handleOpenRecent,
    handleToggleStar,
    handleRevealFolder,
    handlePromptRemove,
    handleConfirmRemoveFromRecents,
    handleConfirmDeleteFromDisk,
  };
}
