import { useRef, useCallback, useEffect } from 'react';
import { Editor } from '@tiptap/react';
import { EditorState } from '@tiptap/pm/state';
import { exportDocument } from './DocsExportHelper';
import { recordRecentDocFromEditor, saveRecentDoc } from './home/DocsRecentStorage';
import { DocsOpenPayload } from './home/DocsHomeView';
import {
  readFallbackFileInput,
  performAutoSave,
  performSaveDocument,
} from './docsFileOpsHelper';

interface UseDocsFileOpsProps {
  editor: Editor | null;
  title: string;
  setTitle: (t: string) => void;
  currentFilePath: string | null;
  setCurrentFilePath: (p: string | null) => void;
  setIsDirty: (d: boolean) => void;
  flashStatus: (msg: string) => void;
  onReplaceDocument?: (payload: DocsOpenPayload) => void;
}

/** Replaces editor content and resets ProseMirror Undo history when staying in the same instance. */
function resetEditorContentWithoutHistory(editor: Editor, htmlContent: string): void {
  editor.commands.setContent(htmlContent, { emitUpdate: false });
  const freshState = EditorState.create({
    doc: editor.state.doc,
    schema: editor.state.schema,
    plugins: editor.state.plugins,
  });
  editor.view.updateState(freshState);
}

export function useDocsFileOps({
  editor,
  title,
  setTitle,
  currentFilePath,
  setCurrentFilePath,
  setIsDirty,
  flashStatus,
  onReplaceDocument,
}: UseDocsFileOpsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const draftIdRef = useRef<string>(`draft-${Date.now()}`);
  const titleRef = useRef(title);
  const currentFilePathRef = useRef<string | null>(currentFilePath);
  const isDirtyRef = useRef(false);
  const isSavingRef = useRef(false);
  const editVersionRef = useRef(0);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  useEffect(() => {
    currentFilePathRef.current = currentFilePath;
  }, [currentFilePath]);

  const flushAutoSave = useCallback(
    async (force = false): Promise<boolean> => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      if (!editor) return false;

      while (inFlightSaveRef.current) {
        await inFlightSaveRef.current;
      }
      if (!isDirtyRef.current && !force) return true;

      let shouldRetry = false;
      const savePromise = (async (): Promise<boolean> => {
        isSavingRef.current = true;
        const versionAtStart = editVersionRef.current;
        flashStatus('Saving...');
        try {
          const res = await performAutoSave({
            editor,
            title: titleRef.current || 'Untitled document',
            activePath: currentFilePathRef.current,
            draftId: draftIdRef.current,
          });

          if (res.success) {
            if (res.filePath && res.filePath !== currentFilePathRef.current) {
              currentFilePathRef.current = res.filePath;
              setCurrentFilePath(res.filePath);
            }
            if (editVersionRef.current === versionAtStart) {
              isDirtyRef.current = false;
              setIsDirty(false);
              flashStatus('All changes saved');
            } else {
              shouldRetry = true;
            }
            return true;
          }
          flashStatus('Save error');
          return false;
        } catch (err) {
          console.error('Auto-save exception:', err);
          flashStatus('Save error');
          return false;
        } finally {
          isSavingRef.current = false;
          inFlightSaveRef.current = null;
        }
      })();

      inFlightSaveRef.current = savePromise;
      const result = await savePromise;

      // Never leave edits made during an in-flight save stranded unsaved.
      if (shouldRetry) {
        if (force) {
          return await flushAutoSave(true);
        }
        if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = setTimeout(() => {
          void flushAutoSave(false);
        }, 1000);
      }
      return result;
    },
    [editor, setCurrentFilePath, setIsDirty, flashStatus]
  );

  const scheduleAutoSave = useCallback(() => {
    editVersionRef.current += 1;
    isDirtyRef.current = true;
    setIsDirty(true);
    flashStatus('Saving...');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      void flushAutoSave(false);
    }, 1000);
  }, [flushAutoSave, setIsDirty, flashStatus]);

  useEffect(
    () => () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    },
    []
  );

  const handleSaveDocument = useCallback(
    async (forceSaveAs: boolean | unknown = false): Promise<boolean> => {
      if (!editor) return false;
      const saveAsRequested = forceSaveAs === true;

      // Plain Save (Ctrl+S) always saves cleanly into the isolated Solstice working copy.
      if (!saveAsRequested) {
        const ok = await flushAutoSave(true);
        if (ok) flashStatus('Saved to disk');
        return ok;
      }

      flashStatus('Saving...');
      const res = await performSaveDocument({
        editor,
        title: titleRef.current || 'Untitled document',
        activePath: currentFilePathRef.current,
        isSaveAs: true,
      });

      if (res.canceled) {
        flashStatus(isDirtyRef.current ? 'Unsaved changes' : 'All changes saved');
        return false;
      }
      if (res.success) {
        if (res.isExternal) {
          // External Save As writes a standalone copy without switching the active working copy.
          if (isDirtyRef.current) {
            await flushAutoSave(true);
          }
          flashStatus('Saved copy to disk');
          return true;
        }
        if (res.filePath) {
          currentFilePathRef.current = res.filePath;
          setCurrentFilePath(res.filePath);
        }
        if (res.title) {
          titleRef.current = res.title;
          setTitle(res.title);
        }
        isDirtyRef.current = false;
        setIsDirty(false);
        flashStatus('Saved to disk');
        return true;
      }
      flashStatus('Save error');
      return false;
    },
    [editor, flushAutoSave, setTitle, setCurrentFilePath, setIsDirty, flashStatus]
  );

  const handleSaveAsDocument = useCallback(async (): Promise<boolean> => {
    return handleSaveDocument(true);
  }, [handleSaveDocument]);

  const promptUnsavedGuard = useCallback(async (): Promise<boolean> => {
    if (!isDirtyRef.current && !isSavingRef.current) return true;
    await flushAutoSave(isDirtyRef.current);
    return true;
  }, [flushAutoSave]);

  const handleTitleChange = useCallback(
    async (newTitle: string) => {
      const trimmed = newTitle.trim() || 'Untitled document';
      if (trimmed === titleRef.current) return;
      editVersionRef.current += 1;
      titleRef.current = trimmed;
      setTitle(trimmed);
      isDirtyRef.current = true;
      setIsDirty(true);
      await flushAutoSave(true);
    },
    [setTitle, setIsDirty, flushAutoSave]
  );

  const handleNewDocument = useCallback(async () => {
    if (!editor) return;
    const canProceed = await promptUnsavedGuard();
    if (!canProceed) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    if (onReplaceDocument) {
      onReplaceDocument({
        title: 'Untitled document',
        content: '<p></p>',
        filePath: null,
        format: 'html',
        documentId: `blank-${Date.now()}`,
      });
      return;
    }

    resetEditorContentWithoutHistory(editor, '<p></p>');
    titleRef.current = 'Untitled document';
    setTitle('Untitled document');
    currentFilePathRef.current = null;
    setCurrentFilePath(null);
    draftIdRef.current = `draft-${Date.now()}`;
    isDirtyRef.current = false;
    setIsDirty(false);
    flashStatus('New document created');
  }, [editor, promptUnsavedGuard, onReplaceDocument, setTitle, setCurrentFilePath, setIsDirty, flashStatus]);

  const handleOpenFile = useCallback(
    async (targetPath?: string) => {
      if (!editor) return;
      const canProceed = await promptUnsavedGuard();
      if (!canProceed) return;

      if (!window.solsticeAPI?.docsOpenFile) {
        fileInputRef.current?.click();
        return;
      }

      const res = await window.solsticeAPI.docsOpenFile(targetPath);
      if (res.canceled) return;
      if (res.success && res.content !== undefined) {
        const loadedTitle = res.title || 'Untitled document';
        if (autoSaveTimerRef.current) {
          clearTimeout(autoSaveTimerRef.current);
          autoSaveTimerRef.current = null;
        }

        if (onReplaceDocument) {
          if (res.filePath) {
            saveRecentDoc({
              title: loadedTitle,
              filePath: res.filePath,
              format: res.format,
              snippet: res.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 220),
              previewHtml: res.content.slice(0, 1000),
            });
          }
          onReplaceDocument({
            title: loadedTitle,
            content: res.content,
            filePath: res.filePath || null,
            format: res.format,
            documentId: `${res.filePath || loadedTitle}-${Date.now()}`,
          });
          return;
        }

        resetEditorContentWithoutHistory(editor, res.content);
        titleRef.current = loadedTitle;
        setTitle(loadedTitle);
        currentFilePathRef.current = res.filePath || null;
        setCurrentFilePath(res.filePath || null);
        draftIdRef.current = `draft-${Date.now()}`;
        isDirtyRef.current = false;
        setIsDirty(false);
        if (res.filePath) {
          recordRecentDocFromEditor(editor, loadedTitle, res.filePath, res.format);
        }
        flashStatus('Opened file');
      } else if (res.error) {
        flashStatus(`Error: ${res.error}`);
      }
    },
    [editor, promptUnsavedGuard, onReplaceDocument, setTitle, setCurrentFilePath, setIsDirty, flashStatus]
  );

  const handleExport = useCallback(
    async (fmt: 'docx' | 'pdf' | 'md' | 'html' | 'txt') => {
      const activeTitle = titleRef.current || 'Untitled document';
      const res = await exportDocument(editor, activeTitle, fmt);
      if (res.canceled) return;
      if (res.viaPrintDialog) {
        flashStatus('Opened print dialog');
        return;
      }
      flashStatus(res.success ? 'Exported successfully' : 'Export error');
    },
    [editor, flashStatus]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && editor) {
        readFallbackFileInput(file, editor, ({ title: loadedTitle, content }) => {
          if (onReplaceDocument) {
            onReplaceDocument({
              title: loadedTitle,
              content,
              filePath: null,
              format: 'html',
              documentId: `upload-${Date.now()}`,
            });
            return;
          }
          resetEditorContentWithoutHistory(editor, content);
          titleRef.current = loadedTitle;
          setTitle(loadedTitle);
          currentFilePathRef.current = null;
          setCurrentFilePath(null);
          draftIdRef.current = `draft-${Date.now()}`;
          isDirtyRef.current = false;
          setIsDirty(false);
          flashStatus('Opened file');
        });
      }
    },
    [editor, onReplaceDocument, setTitle, setCurrentFilePath, setIsDirty, flashStatus]
  );

  return {
    fileInputRef,
    handleNewDocument,
    handleOpenFile,
    handleSaveDocument,
    handleSaveAsDocument,
    handleExport,
    handleFileChange,
    handleTitleChange,
    flushAutoSave,
    scheduleAutoSave,
    promptUnsavedGuard,
  };
}
