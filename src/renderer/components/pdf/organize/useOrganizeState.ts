import { useState, useCallback, useEffect, useRef } from 'react';
import { OrganizePage } from './PdfOrganizeTypes';

/** Manages page ordering, multi-select, batch edits, and undo history for Organize Pages. */
export function useOrganizeState(pages: OrganizePage[], setPages: React.Dispatch<React.SetStateAction<OrganizePage[]>>, initialPages: OrganizePage[]) {
  const [history, setHistory] = useState<OrganizePage[][]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const lastClickedIndexRef = useRef<number | null>(null);

  const commitPages = useCallback(
    (updater: (prev: OrganizePage[]) => OrganizePage[]) => {
      setPages((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setHistory((h) => [...h.slice(-19), prev]);
        return next;
      });
    },
    [setPages]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const snapshot = prev[prev.length - 1];
      setPages(snapshot);
      return prev.slice(0, -1);
    });
  }, [setPages]);

  const handleSelectPage = useCallback(
    (index: number, e: React.MouseEvent) => {
      const clicked = pages[index];
      if (!clicked) return;

      if (e.shiftKey && lastClickedIndexRef.current !== null) {
        const start = Math.min(lastClickedIndexRef.current, index);
        const end = Math.max(lastClickedIndexRef.current, index);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          for (let i = start; i <= end; i++) {
            if (pages[i]) next.add(pages[i].id);
          }
          return next;
        });
      } else {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          if (next.has(clicked.id)) next.delete(clicked.id);
          else next.add(clicked.id);
          return next;
        });
        lastClickedIndexRef.current = index;
      }
    },
    [pages]
  );

  const handleSelectAll = useCallback(() => {
    setSelectedIds(new Set(pages.map((p) => p.id)));
  }, [pages]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
    lastClickedIndexRef.current = null;
  }, []);

  const handleReorderPages = useCallback(
    (fromIndex: number, toIndex: number, position: 'before' | 'after') => {
      commitPages((prev) => {
        const copy = [...prev];
        const [moved] = copy.splice(fromIndex, 1);
        let insertIndex = toIndex;
        if (fromIndex < toIndex) {
          insertIndex = position === 'before' ? toIndex - 1 : toIndex;
        } else {
          insertIndex = position === 'after' ? toIndex + 1 : toIndex;
        }
        insertIndex = Math.max(0, Math.min(copy.length, insertIndex));
        copy.splice(insertIndex, 0, moved);
        return copy;
      });
    },
    [commitPages]
  );

  const handleRotatePage = useCallback(
    (index: number, delta: number) => {
      commitPages((prev) =>
        prev.map((p, i) => (i === index ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p))
      );
    },
    [commitPages]
  );

  const handleRotateAll = useCallback(
    (delta: number) => {
      commitPages((prev) =>
        prev.map((p) => ({ ...p, rotation: (p.rotation + delta + 360) % 360 }))
      );
    },
    [commitPages]
  );

  const handleDeletePage = useCallback(
    (index: number) => {
      const targetId = pages[index]?.id;
      commitPages((prev) => prev.filter((_, i) => i !== index));
      if (targetId) {
        setSelectedIds((prev) => {
          if (!prev.has(targetId)) return prev;
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
      }
    },
    [commitPages, pages]
  );

  const handleDuplicatePage = useCallback(
    (index: number) => {
      commitPages((prev) => {
        const target = prev[index];
        if (!target) return prev;
        const copy = [...prev];
        copy.splice(index + 1, 0, {
          ...target,
          id: `${target.fileId}-dup-${Date.now()}-${Math.random()}`,
        });
        return copy;
      });
    },
    [commitPages]
  );

  const handleBatchRotate = useCallback(
    (delta: number) => {
      if (selectedIds.size === 0) return;
      commitPages((prev) =>
        prev.map((p) =>
          selectedIds.has(p.id) ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p
        )
      );
    },
    [commitPages, selectedIds]
  );

  const handleBatchDuplicate = useCallback(() => {
    if (selectedIds.size === 0) return;
    commitPages((prev) => {
      const out: OrganizePage[] = [];
      for (const p of prev) {
        out.push(p);
        if (selectedIds.has(p.id)) {
          out.push({ ...p, id: `${p.fileId}-dup-${Date.now()}-${Math.random()}` });
        }
      }
      return out;
    });
  }, [commitPages, selectedIds]);

  const handleBatchDelete = useCallback(() => {
    if (selectedIds.size === 0) return;
    commitPages((prev) => prev.filter((p) => !selectedIds.has(p.id)));
    setSelectedIds(new Set());
  }, [commitPages, selectedIds]);

  const handleReverseOrder = useCallback(() => {
    commitPages((prev) => [...prev].reverse());
  }, [commitPages]);

  const handleResetOrder = useCallback(() => {
    commitPages(() => initialPages);
    setSelectedIds(new Set());
  }, [commitPages, initialPages]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.size > 0 && previewIndex === null) {
        e.preventDefault();
        handleBatchDelete();
      } else if (e.key === 'Escape' && selectedIds.size > 0 && previewIndex === null) {
        e.preventDefault();
        e.stopPropagation();
        handleClearSelection();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleUndo, handleBatchDelete, handleClearSelection, selectedIds.size, previewIndex]);

  return {
    history,
    selectedIds,
    previewIndex,
    setPreviewIndex,
    handleUndo,
    handleSelectPage,
    handleSelectAll,
    handleClearSelection,
    handleReorderPages,
    handleRotatePage,
    handleRotateAll,
    handleDeletePage,
    handleDuplicatePage,
    handleBatchRotate,
    handleBatchDuplicate,
    handleBatchDelete,
    handleReverseOrder,
    handleResetOrder,
  };
}
