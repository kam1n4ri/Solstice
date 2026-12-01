import { useRef, useState } from 'react';
import {
  PhotoCropRect,
  PhotoLayer,
  PhotoProject,
  PhotoSnapGuide,
  PhotoToolId,
} from './engine/photoTypes';
import { HandleHit, hitTestHandles, hitTestLayers } from './engine/photoHitTest';
import {
  applyAspectCropDrag,
  moveLayerWithSnap,
  resizeLayerFromDrag,
} from './photoPointerTransforms';
import { usePhotoBrushBuffer } from './usePhotoBrushBuffer';

interface UsePhotoStagePointerParams {
  project: PhotoProject;
  selectedLayerId: string | null;
  activeTool: PhotoToolId;
  zoom: number;
  pan: { x: number; y: number };
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  isSpaceDown: boolean;
  brushSize: number;
  brushOpacity: number;
  brushColor: string;
  cropRect: PhotoCropRect;
  cropAspect: string;
  setCropRect: React.Dispatch<React.SetStateAction<PhotoCropRect>>;
  onSelectLayer: (id: string | null) => void;
  onCommitProject: (updater: (prev: PhotoProject) => PhotoProject, recordHistory?: boolean) => void;
  onSampleColor: (hex: string) => void;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement>;
}

type DragState =
  | { kind: 'pan'; startX: number; startY: number; origPan: { x: number; y: number } }
  | { kind: 'move'; startPt: { x: number; y: number }; origLayer: PhotoLayer }
  | { kind: 'resize'; handle: Exclude<HandleHit, null | 'rot'>; startPt: { x: number; y: number }; origLayer: PhotoLayer }
  | { kind: 'rotate'; center: { x: number; y: number }; origLayer: PhotoLayer }
  | { kind: 'paint'; lastPt: { x: number; y: number } }
  | { kind: 'crop'; startPt: { x: number; y: number } };

export function usePhotoStagePointer(params: UsePhotoStagePointerParams) {
  const {
    project,
    selectedLayerId,
    activeTool,
    zoom,
    pan,
    setPan,
    isSpaceDown,
    brushSize,
    brushOpacity,
    brushColor,
    cropAspect,
    setCropRect,
    onSelectLayer,
    onCommitProject,
    onSampleColor,
    canvasRef,
    overlayCanvasRef,
  } = params;

  const [snapGuides, setSnapGuides] = useState<PhotoSnapGuide[]>([]);
  const dragRef = useRef<DragState | null>(null);
  const selectedLayer = project.layers.find((l) => l.id === selectedLayerId) || null;

  const { initStroke, extendStroke, commitStroke, sampleColorAt } = usePhotoBrushBuffer(
    project,
    selectedLayerId,
    overlayCanvasRef
  );

  const clientToCanvas = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * project.width,
      y: ((clientY - rect.top) / rect.height) * project.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 1 || isSpaceDown) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, origPan: { ...pan } };
      return;
    }
    if (e.button !== 0) return;

    const pt = clientToCanvas(e.clientX, e.clientY);

    if (activeTool === 'eyedropper') {
      const hex = sampleColorAt(pt);
      if (hex) onSampleColor(hex);
      return;
    }

    if (activeTool === 'crop') {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { kind: 'crop', startPt: pt };
      setCropRect({ x: Math.round(pt.x), y: Math.round(pt.y), width: 24, height: 24 });
      return;
    }

    if (activeTool === 'brush' || activeTool === 'eraser') {
      e.currentTarget.setPointerCapture(e.pointerId);
      initStroke(activeTool, pt, brushSize, brushColor, brushOpacity);
      dragRef.current = { kind: 'paint', lastPt: pt };
      return;
    }

    if (activeTool === 'select') {
      if (selectedLayer && !selectedLayer.locked) {
        const hit = hitTestHandles(selectedLayer, pt.x, pt.y, zoom);
        if (hit === 'rot') {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = {
            kind: 'rotate',
            center: { x: selectedLayer.x + selectedLayer.width / 2, y: selectedLayer.y + selectedLayer.height / 2 },
            origLayer: selectedLayer,
          };
          return;
        }
        if (hit) {
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { kind: 'resize', handle: hit, startPt: pt, origLayer: selectedLayer };
          return;
        }
      }

      const layer = hitTestLayers(project.layers, pt.x, pt.y);
      onSelectLayer(layer?.id || null);
      if (layer && !layer.locked) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { kind: 'move', startPt: pt, origLayer: layer };
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === 'pan') {
      setPan({ x: drag.origPan.x + (e.clientX - drag.startX), y: drag.origPan.y + (e.clientY - drag.startY) });
      return;
    }

    const pt = clientToCanvas(e.clientX, e.clientY);

    if (drag.kind === 'crop') {
      setCropRect(applyAspectCropDrag(drag.startPt, pt, cropAspect, project.width, project.height));
      return;
    }

    if (drag.kind === 'paint') {
      extendStroke(drag.lastPt, pt, brushSize, brushColor, brushOpacity);
      drag.lastPt = pt;
      return;
    }

    if (drag.kind === 'move') {
      const { layer, guides } = moveLayerWithSnap(
        drag.origLayer,
        pt.x - drag.startPt.x,
        pt.y - drag.startPt.y,
        project.width,
        project.height
      );
      setSnapGuides(guides);
      onCommitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === layer.id ? layer : l)),
      }), false);
      return;
    }

    if (drag.kind === 'rotate') {
      const angle = Math.round((Math.atan2(pt.y - drag.center.y, pt.x - drag.center.x) * 180) / Math.PI + 90);
      onCommitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === drag.origLayer.id ? { ...l, rotation: angle } : l)),
      }), false);
      return;
    }

    if (drag.kind === 'resize') {
      const resized = resizeLayerFromDrag(
        drag.origLayer,
        drag.handle,
        pt.x - drag.startPt.x,
        pt.y - drag.startPt.y,
        e.shiftKey || drag.origLayer.kind === 'image'
      );
      onCommitProject((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === resized.id ? resized : l)),
      }), false);
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    setSnapGuides([]);
    if (!drag) return;
    if (drag.kind === 'move' || drag.kind === 'resize' || drag.kind === 'rotate') {
      onCommitProject((prev) => prev, true);
    } else if (drag.kind === 'paint') {
      commitStroke(onCommitProject);
    }
  };

  return { snapGuides, handlePointerDown, handlePointerMove, handlePointerUp };
}
