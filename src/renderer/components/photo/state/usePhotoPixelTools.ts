import { useCallback, useEffect, useRef, useState } from 'react';
import { PhotoDocument, PhotoLayer, PhotoLayerTransform } from '@shared/types/photo';
import { PhotoGpuRenderer } from '../engine/PhotoGpuRenderer';
import { PhotoCamera } from '../engine/photoMatrixUtils';
import {
  computeSelectionSize,
  createLassoSelection,
  createMagicWandSelection,
  createMarqueeSelection,
  invertSelectionMask,
  PhotoSelectionMask,
  selectAllMask,
  SelectionCombineMode,
  selectionToMaskCanvas,
} from '../engine/photoSelectionEngine';
import {
  clearSelectionFromLayerCanvas,
  extractSelectionFromLayerCanvas,
  PhotoBrushStrokeSession,
} from '../engine/photoBrushEngine';
import { makeId } from './photoDefaults';
import { getSelectedLayer, insertLayerAboveSelected, isTransformableLayer, updateLayerById } from './photoLayerOps';

interface UsePhotoPixelToolsArgs {
  activeDoc: PhotoDocument | null;
  camera: PhotoCamera;
  viewportSizeRef: React.MutableRefObject<{ w: number; h: number }>;
  rendererRef: React.MutableRefObject<PhotoGpuRenderer | null>;
  foregroundColor: string;
  previewDocChange: (updater: (doc: PhotoDocument) => PhotoDocument) => void;
  commitDocChange: (label: string, updater: (doc: PhotoDocument) => PhotoDocument) => void;
  showToast: (msg: string) => void;
  onAssetThumbBump: () => void;
}

function docPointToLayerPixel(
  docX: number,
  docY: number,
  t: PhotoLayerTransform,
  canvasW: number,
  canvasH: number
): { px: number; py: number } {
  const cx = t.x + t.width * 0.5;
  const cy = t.y + t.height * 0.5;
  const dx = docX - cx;
  const dy = docY - cy;
  const rad = (-t.rotation * Math.PI) / 180;
  const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
  let lx = rx + t.width * 0.5;
  let ly = ry + t.height * 0.5;
  if (t.flipX) lx = t.width - lx;
  if (t.flipY) ly = t.height - ly;
  return {
    px: (lx / Math.max(1, t.width)) * canvasW,
    py: (ly / Math.max(1, t.height)) * canvasH,
  };
}

function markCanvasForSave(renderer: PhotoGpuRenderer, assetId: string): void {
  renderer.tiles.markPendingPersist(assetId);
}

export function usePhotoPixelTools({
  activeDoc,
  camera,
  viewportSizeRef,
  rendererRef,
  foregroundColor,
  previewDocChange,
  commitDocChange,
  showToast,
  onAssetThumbBump,
}: UsePhotoPixelToolsArgs) {
  // Selection state
  const [selection, setSelection] = useState<PhotoSelectionMask | null>(null);
  const [marqueeShape, setMarqueeShape] = useState<'rect' | 'ellipse'>('rect');
  const [selectionMode, setSelectionMode] = useState<SelectionCombineMode>('replace');
  const [selectionFeather, setSelectionFeather] = useState(0);
  const [wandTolerance, setWandTolerance] = useState(32);
  const [wandContiguous, setWandContiguous] = useState(true);

  // Brush & Eraser state
  const [brushSize, setBrushSize] = useState(48);
  const [brushHardness, setBrushHardness] = useState(75);
  const [brushOpacity, setBrushOpacity] = useState(100);
  const [paintMaskMode, setPaintMaskMode] = useState(false);

  const activeStrokeRef = useRef<{
    session: PhotoBrushStrokeSession;
    layerId: string;
    liveAssetId: string;
    isMaskPaint: boolean;
    mode: 'brush' | 'eraser';
    transform: PhotoLayerTransform;
    docSnapshot: PhotoDocument;
    maskW: number;
    maskH: number;
  } | null>(null);

  // Clear selection when switching documents
  useEffect(() => {
    setSelection(null);
  }, [activeDoc?.id]);

  const applyMarqueeSelection = useCallback(
    (rectDoc: { x: number; y: number; w: number; h: number }, modeOverride?: SelectionCombineMode) => {
      if (!activeDoc) return;
      const mode = modeOverride || selectionMode;
      setSelection((prev) =>
        createMarqueeSelection(activeDoc.width, activeDoc.height, marqueeShape, rectDoc, mode, prev, selectionFeather)
      );
    },
    [activeDoc, marqueeShape, selectionMode, selectionFeather]
  );

  const applyLassoSelection = useCallback(
    (pointsDoc: Array<{ x: number; y: number }>, modeOverride?: SelectionCombineMode) => {
      if (!activeDoc) return;
      const mode = modeOverride || selectionMode;
      setSelection((prev) =>
        createLassoSelection(activeDoc.width, activeDoc.height, pointsDoc, mode, prev, selectionFeather)
      );
    },
    [activeDoc, selectionMode, selectionFeather]
  );

  const applyMagicWandAt = useCallback(
    (docX: number, docY: number, modeOverride?: SelectionCombineMode) => {
      if (!activeDoc || !rendererRef.current) return;
      if (docX < 0 || docY < 0 || docX > activeDoc.width || docY > activeDoc.height) return;
      const mode = modeOverride || selectionMode;
      const snap = rendererRef.current.readCompositeRgba(activeDoc, 1024);
      setSelection((prev) =>
        createMagicWandSelection(
          snap.rgba,
          snap.width,
          snap.height,
          activeDoc.width,
          activeDoc.height,
          docX,
          docY,
          wandTolerance,
          wandContiguous,
          mode,
          prev,
          selectionFeather
        )
      );
    },
    [activeDoc, rendererRef, selectionMode, wandTolerance, wandContiguous, selectionFeather]
  );

  const selectAll = useCallback(() => {
    if (!activeDoc) return;
    setSelection(selectAllMask(activeDoc.width, activeDoc.height));
  }, [activeDoc]);

  const deselect = useCallback(() => setSelection(null), []);

  const invertSelection = useCallback(() => {
    setSelection((prev) => (prev ? invertSelectionMask(prev) : null));
  }, []);

  /** Converts the active selection into a non-destructive Painted Layer Mask on the selected layer. */
  const maskFromSelection = useCallback(() => {
    if (!activeDoc || !selection || !rendererRef.current) return;
    const target = getSelectedLayer(activeDoc);
    if (!target || !isTransformableLayer(target)) {
      showToast('Select an image, text, or shape layer to mask');
      return;
    }
    const maskCanvas = selectionToMaskCanvas(selection);
    const maskAssetId = `${makeId('mask')}.png`;
    rendererRef.current.tiles.registerMaskCanvas(maskAssetId, maskCanvas);
    markCanvasForSave(rendererRef.current, maskAssetId);

    commitDocChange('Mask from Selection', (d) =>
      updateLayerById(d, target.id, (l) => ({
        ...l,
        mask: {
          enabled: true,
          inverted: false,
          shape: 'painted',
          x: 0,
          y: 0,
          width: 1,
          height: 1,
          feather: 0,
          assetId: maskAssetId,
        },
      }))
    );
    setSelection(null);
    showToast('Applied selection as Layer Mask');
  }, [activeDoc, selection, rendererRef, commitDocChange, showToast]);

  /** Erases only the selected pixels from the active pixel/image layer. */
  const clearSelectedPixels = useCallback(async () => {
    if (!activeDoc || !selection || !rendererRef.current) return;
    const target = getSelectedLayer(activeDoc);
    if (!target || target.kind !== 'image' || !target.assetId || target.locked) {
      showToast('Select an unlocked pixel or image layer to clear pixels');
      return;
    }
    const base = await rendererRef.current.tiles.getEditableCanvas(target.assetId);
    if (!base) return;
    const cleared = clearSelectionFromLayerCanvas(base, target.transform, selection);
    const nextAssetId = `${makeId('px')}.png`;
    rendererRef.current.tiles.registerCanvasAsset(nextAssetId, cleared);
    markCanvasForSave(rendererRef.current, nextAssetId);

    commitDocChange('Clear Selection', (d) =>
      updateLayerById(d, target.id, (l) => ({ ...l, assetId: nextAssetId }))
    );
    onAssetThumbBump();
  }, [activeDoc, selection, rendererRef, commitDocChange, showToast, onAssetThumbBump]);

  /** Copies only the selected pixels into a brand new transparent layer above the active layer (Ctrl+J). */
  const duplicateSelectionToLayer = useCallback(async () => {
    if (!activeDoc || !selection || !rendererRef.current) return;
    const target = getSelectedLayer(activeDoc);
    if (!target || target.kind !== 'image' || !target.assetId) {
      showToast('Select an image or paint layer to copy selection from');
      return;
    }
    const base = await rendererRef.current.tiles.getEditableCanvas(target.assetId);
    if (!base) return;
    const extracted = extractSelectionFromLayerCanvas(base, target.transform, selection);
    if (!extracted) return;

    const nextAssetId = `${makeId('px')}.png`;
    rendererRef.current.tiles.registerCanvasAsset(nextAssetId, extracted.canvas);
    markCanvasForSave(rendererRef.current, nextAssetId);

    const newLayer: PhotoLayer = {
      id: makeId('layer'),
      name: `${target.name} cutout`,
      kind: 'image',
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'normal',
      parentId: target.parentId,
      assetId: nextAssetId,
      naturalWidth: extracted.canvas.width,
      naturalHeight: extracted.canvas.height,
      transform: {
        x: extracted.x,
        y: extracted.y,
        width: extracted.width,
        height: extracted.height,
        rotation: 0,
        flipX: false,
        flipY: false,
      },
      mask: null,
    };
    commitDocChange('Copy Selection to Layer', (d) => insertLayerAboveSelected(d, newLayer));
    setSelection(null);
    onAssetThumbBump();
    showToast('Copied selection to new layer');
  }, [activeDoc, selection, rendererRef, commitDocChange, showToast, onAssetThumbBump]);

  /** Begins a 60fps Brush or Eraser stroke (either on a pixel layer or on the layer's Painted Mask). */
  const startBrushStroke = useCallback(
    (docX: number, docY: number, mode: 'brush' | 'eraser') => {
      if (!activeDoc || !rendererRef.current) return;
      const renderer = rendererRef.current;
      let workingDoc = activeDoc;
      let target = getSelectedLayer(workingDoc);

      // 1. Painted Layer Mask Mode
      if (paintMaskMode && target && isTransformableLayer(target)) {
        const { w: maskW, h: maskH } = computeSelectionSize(workingDoc.width, workingDoc.height);
        let baseMask: HTMLCanvasElement | null = null;
        if (target.mask?.shape === 'painted' && target.mask.assetId) {
          baseMask = renderer.tiles.getEditableCanvasSync(target.mask.assetId);
        }
        if (!baseMask) {
          baseMask = document.createElement('canvas');
          baseMask.width = maskW;
          baseMask.height = maskH;
          const mctx = baseMask.getContext('2d')!;
          mctx.fillStyle = '#ffffff';
          mctx.fillRect(0, 0, maskW, maskH);
        }

        const liveMaskId = `__live_mask_${target.id}`;
        const sizeMaskPx = brushSize * (baseMask.width / Math.max(1, workingDoc.width));
        const session = new PhotoBrushStrokeSession({
          baseCanvas: baseMask,
          sizePx: sizeMaskPx,
          hardness: brushHardness,
          opacity: brushOpacity,
          color: foregroundColor,
          mode,
          isMaskPaint: true,
          selection,
        });

        const mx = (docX / Math.max(1, workingDoc.width)) * baseMask.width;
        const my = (docY / Math.max(1, workingDoc.height)) * baseMask.height;
        session.addPoint(mx, my);
        renderer.tiles.updateLiveMaskCanvas(liveMaskId, session.outCanvas);

        workingDoc = updateLayerById(workingDoc, target.id, (l) => ({
          ...l,
          mask: {
            enabled: true,
            inverted: l.mask?.inverted ?? false,
            shape: 'painted',
            x: 0,
            y: 0,
            width: 1,
            height: 1,
            feather: 0,
            assetId: liveMaskId,
          },
        }));
        previewDocChange(() => workingDoc);
        renderer.renderViewport(workingDoc, camera, viewportSizeRef.current.w, viewportSizeRef.current.h);

        activeStrokeRef.current = {
          session,
          layerId: target.id,
          liveAssetId: liveMaskId,
          isMaskPaint: true,
          mode,
          transform: target.transform,
          docSnapshot: workingDoc,
          maskW: baseMask.width,
          maskH: baseMask.height,
        };
        return;
      }

      // 2. Pixel Painting / Erasing Mode
      let baseCanvas: HTMLCanvasElement | null = null;
      if (target && target.kind === 'image' && target.assetId && !target.locked) {
        baseCanvas = renderer.tiles.getEditableCanvasSync(target.assetId);
      } else if (mode === 'brush') {
        // Automatically create a fresh transparent Paint Layer right above the current layer
        const freshW = Math.min(4096, workingDoc.width);
        const freshH = Math.min(4096, workingDoc.height);
        baseCanvas = document.createElement('canvas');
        baseCanvas.width = freshW;
        baseCanvas.height = freshH;
        const liveId = `__live_px_${Date.now()}`;
        renderer.tiles.registerCanvasAsset(liveId, baseCanvas);
        const paintLayer: PhotoLayer = {
          id: makeId('paint'),
          name: 'Paint Layer',
          kind: 'image',
          visible: true,
          locked: false,
          opacity: 100,
          blendMode: 'normal',
          parentId: target?.parentId ?? null,
          assetId: liveId,
          naturalWidth: freshW,
          naturalHeight: freshH,
          transform: {
            x: 0,
            y: 0,
            width: workingDoc.width,
            height: workingDoc.height,
            rotation: 0,
            flipX: false,
            flipY: false,
          },
          mask: null,
        };
        workingDoc = insertLayerAboveSelected(workingDoc, paintLayer);
        target = paintLayer;
      } else {
        showToast('Select a photo or paint layer to erase (or turn on Paint Mask)');
        return;
      }

      if (!baseCanvas || !target) return;
      const liveAssetId = `__live_px_${target.id}`;
      const pxPerDoc = baseCanvas.width / Math.max(1, target.transform.width);
      const session = new PhotoBrushStrokeSession({
        baseCanvas,
        sizePx: brushSize * pxPerDoc,
        hardness: brushHardness,
        opacity: brushOpacity,
        color: foregroundColor,
        mode,
        isMaskPaint: false,
        selection,
        layerTransform: target.transform,
      });

      const pt = docPointToLayerPixel(docX, docY, target.transform, baseCanvas.width, baseCanvas.height);
      const cloned = target.assetId ? renderer.tiles.cloneAssetToLiveGpu(target.assetId, liveAssetId) : false;
      const firstDirty = session.addPoint(pt.px, pt.py);
      if (!cloned) {
        renderer.tiles.initLiveCanvasAsset(liveAssetId, session.outCanvas);
      } else if (firstDirty) {
        renderer.tiles.updateLiveCanvasRegion(liveAssetId, session.outCanvas, firstDirty);
      }

      workingDoc = updateLayerById(workingDoc, target.id, (l) => ({ ...l, assetId: liveAssetId }));
      previewDocChange(() => workingDoc);
      renderer.renderViewport(workingDoc, camera, viewportSizeRef.current.w, viewportSizeRef.current.h);

      activeStrokeRef.current = {
        session,
        layerId: target.id,
        liveAssetId,
        isMaskPaint: false,
        mode,
        transform: target.transform,
        docSnapshot: workingDoc,
        maskW: baseCanvas.width,
        maskH: baseCanvas.height,
      };
    },
    [
      activeDoc,
      rendererRef,
      paintMaskMode,
      brushSize,
      brushHardness,
      brushOpacity,
      foregroundColor,
      selection,
      camera,
      viewportSizeRef,
      previewDocChange,
      showToast,
    ]
  );

  const moveBrushStroke = useCallback(
    (docX: number, docY: number) => {
      const st = activeStrokeRef.current;
      const renderer = rendererRef.current;
      if (!st || !renderer) return;

      if (st.isMaskPaint) {
        const mx = (docX / Math.max(1, st.docSnapshot.width)) * st.maskW;
        const my = (docY / Math.max(1, st.docSnapshot.height)) * st.maskH;
        const dirty = st.session.addPoint(mx, my);
        if (dirty) {
          renderer.tiles.updateLiveMaskCanvas(st.liveAssetId, st.session.outCanvas);
          renderer.renderViewport(st.docSnapshot, camera, viewportSizeRef.current.w, viewportSizeRef.current.h);
        }
      } else {
        const pt = docPointToLayerPixel(docX, docY, st.transform, st.maskW, st.maskH);
        const dirty = st.session.addPoint(pt.px, pt.py);
        if (dirty) {
          renderer.tiles.updateLiveCanvasRegion(st.liveAssetId, st.session.outCanvas, dirty);
          renderer.renderViewport(st.docSnapshot, camera, viewportSizeRef.current.w, viewportSizeRef.current.h);
        }
      }
    },
    [rendererRef, camera, viewportSizeRef]
  );

  const endBrushStroke = useCallback(() => {
    const st = activeStrokeRef.current;
    const renderer = rendererRef.current;
    if (!st || !renderer) return;
    activeStrokeRef.current = null;

    if (st.isMaskPaint) {
      const finalMaskId = `${makeId('mask')}.png`;
      renderer.tiles.registerMaskCanvas(finalMaskId, st.session.outCanvas);
      markCanvasForSave(renderer, finalMaskId);
      commitDocChange('Paint Layer Mask', (d) =>
        updateLayerById(d, st.layerId, (l) => ({
          ...l,
          mask: l.mask ? { ...l.mask, shape: 'painted', assetId: finalMaskId } : l.mask,
        }))
      );
      return;
    }

    const finalAssetId = `${makeId('px')}.png`;
    renderer.tiles.promoteLiveAsset(st.liveAssetId, finalAssetId, st.session.outCanvas);
    markCanvasForSave(renderer, finalAssetId);
    commitDocChange(st.mode === 'eraser' ? 'Erase Stroke' : 'Paint Stroke', (d) =>
      updateLayerById(d, st.layerId, (l) => ({ ...l, assetId: finalAssetId }))
    );
    onAssetThumbBump();
  }, [rendererRef, commitDocChange, onAssetThumbBump]);

  return {
    selection,
    setSelection,
    marqueeShape,
    setMarqueeShape,
    selectionMode,
    setSelectionMode,
    selectionFeather,
    setSelectionFeather,
    wandTolerance,
    setWandTolerance,
    wandContiguous,
    setWandContiguous,
    brushSize,
    setBrushSize,
    brushHardness,
    setBrushHardness,
    brushOpacity,
    setBrushOpacity,
    paintMaskMode,
    setPaintMaskMode,
    applyMarqueeSelection,
    applyLassoSelection,
    applyMagicWandAt,
    selectAll,
    deselect,
    invertSelection,
    maskFromSelection,
    clearSelectedPixels,
    duplicateSelectionToLayer,
    startBrushStroke,
    moveBrushStroke,
    endBrushStroke,
  };
}
