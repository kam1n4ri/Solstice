import { useEffect, useCallback } from 'react';
import { PhotoLayer, PhotoProject, PhotoShapeLayer, PhotoToolId } from './engine/photoTypes';
import { createImageLayer, createPaintLayer, createShapeLayer, createTextLayer, uid } from './engine/photoDefaults';

interface UsePhotoViewActionsParams {
  project: PhotoProject;
  selectedLayer: PhotoLayer | null;
  brushColor: string;
  commitProject: (updater: (prev: PhotoProject) => PhotoProject, record?: boolean) => void;
  setSelectedLayerId: (id: string | null) => void;
  setActiveTool: (t: PhotoToolId) => void;
  resetCropRect: () => void;
  undo: () => void;
  redo: () => void;
  flushAutoSave: (force?: boolean) => Promise<void>;
  setIsSpaceDown: (v: boolean) => void;
}

export function usePhotoViewActions({
  project,
  selectedLayer,
  brushColor,
  commitProject,
  setSelectedLayerId,
  setActiveTool,
  resetCropRect,
  undo,
  redo,
  flushAutoSave,
  setIsSpaceDown,
}: UsePhotoViewActionsParams) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsSpaceDown(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushAutoSave(true);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayer && project.layers.length > 1) {
        e.preventDefault();
        commitProject((prev) => {
          const next = prev.layers.filter((l) => l.id !== selectedLayer.id);
          setSelectedLayerId(next[next.length - 1]?.id || null);
          return { ...prev, layers: next };
        });
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'v') setActiveTool('select');
      else if (k === 'b') setActiveTool('brush');
      else if (k === 'e') setActiveTool('eraser');
      else if (k === 'i') setActiveTool('eyedropper');
      else if (k === 'c') {
        resetCropRect();
        setActiveTool('crop');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setIsSpaceDown(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [undo, redo, flushAutoSave, selectedLayer, project.layers.length, commitProject, resetCropRect, setSelectedLayerId, setActiveTool, setIsSpaceDown]);

  const addImageLayer = useCallback(async () => {
    const res = await window.solsticeAPI?.photoPickImageLayer?.();
    if (!res?.success || !res.imageDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, (project.width * 0.7) / Math.max(1, img.naturalWidth));
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      const layer = createImageLayer(
        res.title || 'Photo Layer',
        res.imageDataUrl!,
        w,
        h,
        Math.round((project.width - w) / 2),
        Math.round((project.height - h) / 2)
      );
      commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
      setSelectedLayerId(layer.id);
      setActiveTool('select');
    };
    img.src = res.imageDataUrl;
  }, [project.width, project.height, commitProject, setSelectedLayerId, setActiveTool]);

  const addPaintLayer = useCallback(() => {
    const layer = createPaintLayer(`Paint ${project.layers.length + 1}`, project.width, project.height);
    commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(layer.id);
    setActiveTool('brush');
  }, [project.layers.length, project.width, project.height, commitProject, setSelectedLayerId, setActiveTool]);

  const addTextLayer = useCallback(
    (presetText?: string, fontSize?: number) => {
      const layer = {
        ...createTextLayer(project.width, project.height, presetText || 'Headline'),
        ...(fontSize ? { fontSize } : {}),
      };
      commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
      setSelectedLayerId(layer.id);
      setActiveTool('select');
    },
    [project.width, project.height, commitProject, setSelectedLayerId, setActiveTool]
  );

  const addShapeLayer = useCallback(
    (kind: PhotoShapeLayer['shapeKind']) => {
      const layer = {
        ...createShapeLayer(project.width, project.height, kind),
        fillColor: brushColor,
      };
      commitProject((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
      setSelectedLayerId(layer.id);
      setActiveTool('select');
    },
    [project.width, project.height, brushColor, commitProject, setSelectedLayerId, setActiveTool]
  );

  const updateLayer = useCallback(
    (id: string, updater: (l: PhotoLayer) => PhotoLayer, record = true) => {
      commitProject(
        (prev) => ({ ...prev, layers: prev.layers.map((l) => (l.id === id ? updater(l) : l)) }),
        record
      );
    },
    [commitProject]
  );

  const handleQuickAction = useCallback(
    (action: 'center-h' | 'center-v' | 'flip-x' | 'flip-y' | 'fit') => {
      if (!selectedLayer) return;
      updateLayer(selectedLayer.id, (l) => {
        if (action === 'center-h') return { ...l, x: Math.round((project.width - l.width) / 2) };
        if (action === 'center-v') return { ...l, y: Math.round((project.height - l.height) / 2) };
        if (action === 'flip-x') return { ...l, flipX: !l.flipX };
        if (action === 'flip-y') return { ...l, flipY: !l.flipY };
        return { ...l, x: 0, y: 0, width: project.width, height: project.height, rotation: 0 };
      });
    },
    [selectedLayer, updateLayer, project.width, project.height]
  );

  const moveLayer = useCallback(
    (id: string, dir: 'up' | 'down') => {
      commitProject((prev) => {
        const idx = prev.layers.findIndex((l) => l.id === id);
        if (idx === -1) return prev;
        const target = dir === 'up' ? idx + 1 : idx - 1;
        if (target < 0 || target >= prev.layers.length) return prev;
        const next = [...prev.layers];
        [next[idx], next[target]] = [next[target], next[idx]];
        return { ...prev, layers: next };
      });
    },
    [commitProject]
  );

  const duplicateLayer = useCallback(
    (id: string) => {
      const src = project.layers.find((l) => l.id === id);
      if (!src) return;
      const clone: PhotoLayer = { ...src, id: uid('dup'), name: `${src.name} copy`, x: src.x + 24, y: src.y + 24 };
      commitProject((prev) => ({ ...prev, layers: [...prev.layers, clone] }));
      setSelectedLayerId(clone.id);
    },
    [project.layers, commitProject, setSelectedLayerId]
  );

  const deleteLayer = useCallback(
    (id: string) => {
      if (project.layers.length <= 1) return;
      commitProject((prev) => {
        const next = prev.layers.filter((l) => l.id !== id);
        if (selectedLayer?.id === id) setSelectedLayerId(next[next.length - 1]?.id || null);
        return { ...prev, layers: next };
      });
    },
    [project.layers.length, selectedLayer?.id, commitProject, setSelectedLayerId]
  );

  return {
    addImageLayer,
    addPaintLayer,
    addTextLayer,
    addShapeLayer,
    updateLayer,
    handleQuickAction,
    moveLayer,
    duplicateLayer,
    deleteLayer,
  };
}
