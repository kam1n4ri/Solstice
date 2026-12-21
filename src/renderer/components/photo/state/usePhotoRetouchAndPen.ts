import { useCallback, useEffect, useRef, useState } from 'react';
import { PhotoBezierPoint, PhotoDocument, PhotoLayerTransform } from '@shared/types/photo';
import { PhotoGpuRenderer } from '../engine/PhotoGpuRenderer';
import { PhotoCamera } from '../engine/photoMatrixUtils';
import { PhotoSelectionMask, selectionToMaskCanvas } from '../engine/photoSelectionEngine';
import { PhotoRetouchStrokeSession, RetouchToolMode } from '../engine/photoRetouchEngine';
import { buildPenShapeLayer, penPathToSelection } from '../engine/photoPenUtils';
import { makeId } from './photoDefaults';
import { getSelectedLayer, insertLayerAboveSelected, isTransformableLayer, updateLayerById } from './photoLayerOps';

interface UsePhotoRetouchAndPenArgs {
  activeDoc: PhotoDocument | null;
  camera: PhotoCamera;
  viewportSizeRef: React.MutableRefObject<{ w: number; h: number }>;
  rendererRef: React.MutableRefObject<PhotoGpuRenderer | null>;
  selection: PhotoSelectionMask | null;
  foregroundColor: string;
  backgroundColor: string;
  previewDocChange: (updater: (doc: PhotoDocument) => PhotoDocument) => void;
  commitDocChange: (label: string, updater: (doc: PhotoDocument) => PhotoDocument) => void;
  onSetSelection: (sel: PhotoSelectionMask | null) => void;
  onSelectMoveTool: () => void;
  showToast: (msg: string) => void;
  onAssetThumbBump: () => void;
}

function docToLayerPx(
  docX: number,
  docY: number,
  t: PhotoLayerTransform,
  cw: number,
  ch: number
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
    px: (lx / Math.max(1, t.width)) * cw,
    py: (ly / Math.max(1, t.height)) * ch,
  };
}

function markAssetForSave(renderer: PhotoGpuRenderer, assetId: string): void {
  renderer.tiles.markPendingPersist(assetId);
}

export function usePhotoRetouchAndPen({
  activeDoc,
  camera,
  viewportSizeRef,
  rendererRef,
  selection,
  foregroundColor,
  backgroundColor,
  previewDocChange,
  commitDocChange,
  onSetSelection,
  onSelectMoveTool,
  showToast,
  onAssetThumbBump,
}: UsePhotoRetouchAndPenArgs) {
  // Retouch state (Spot Heal, Clone Stamp, Blur/Sharpen Brush)
  const [retouchSize, setRetouchSize] = useState(44);
  const [retouchStrength, setRetouchStrength] = useState(85);
  const [blurBrushMode, setBlurBrushMode] = useState<'blur' | 'sharpen'>('blur');
  const [cloneSource, setCloneSource] = useState<{ x: number; y: number } | null>(null);
  const [liveCloneSample, setLiveCloneSample] = useState<{ x: number; y: number } | null>(null);

  // Pen tool state
  const [penPoints, setPenPoints] = useState<PhotoBezierPoint[]>([]);
  const [penClosed, setPenClosed] = useState(false);
  const [penFillEnabled, setPenFillEnabled] = useState(true);
  const [penStrokeWidth, setPenStrokeWidth] = useState(4);
  const penDraggingAnchorRef = useRef(false);

  const activeRetouchRef = useRef<{
    session: PhotoRetouchStrokeSession;
    layerId: string;
    liveAssetId: string;
    label: string;
    transform: PhotoLayerTransform;
    docSnapshot: PhotoDocument;
    cw: number;
    ch: number;
    cloneDeltaDoc?: { dx: number; dy: number };
  } | null>(null);

  // Reset per-document drafts when switching tabs
  useEffect(() => {
    setCloneSource(null);
    setLiveCloneSample(null);
    setPenPoints([]);
    setPenClosed(false);
  }, [activeDoc?.id]);

  const setCloneSourceAt = useCallback(
    (docX: number, docY: number) => {
      setCloneSource({ x: docX, y: docY });
      setLiveCloneSample(null);
      showToast('Clone source set — drag to paint');
    },
    [showToast]
  );

  const startRetouchStroke = useCallback(
    (docX: number, docY: number, tool: 'heal' | 'clone' | 'blur') => {
      if (!activeDoc || !rendererRef.current) return;
      const renderer = rendererRef.current;
      const target = getSelectedLayer(activeDoc);
      if (!target || target.kind !== 'image' || !target.assetId || target.locked) {
        showToast('Select an unlocked photo or paint layer first');
        return;
      }

      if (tool === 'clone' && !cloneSource) {
        showToast('Hold Alt + Click on the photo to set a Clone source first');
        return;
      }

      const editable = renderer.tiles.getEditableRgbaSync(target.assetId);
      if (!editable) return;

      const mode: RetouchToolMode =
        tool === 'blur' ? blurBrushMode : tool;
      const pxPerDoc = editable.width / Math.max(1, target.transform.width);
      const startPx = docToLayerPx(docX, docY, target.transform, editable.width, editable.height);

      let cloneOffsetPx: { dx: number; dy: number } | undefined;
      let cloneDeltaDoc: { dx: number; dy: number } | undefined;
      if (tool === 'clone' && cloneSource) {
        const srcPx = docToLayerPx(cloneSource.x, cloneSource.y, target.transform, editable.width, editable.height);
        cloneOffsetPx = { dx: srcPx.px - startPx.px, dy: srcPx.py - startPx.py };
        cloneDeltaDoc = { dx: cloneSource.x - docX, dy: cloneSource.y - docY };
      }

      const session = new PhotoRetouchStrokeSession({
        rgbaData: editable.data,
        width: editable.width,
        height: editable.height,
        mode,
        sizePx: retouchSize * pxPerDoc,
        hardness: tool === 'heal' ? 45 : 65,
        strength: retouchStrength,
        cloneOffsetPx,
        selection,
        layerTransform: target.transform,
      });

      const liveAssetId = `__live_retouch_${target.id}`;
      // Instant GPU-to-GPU VRAM tile clone (<1ms) — zero 41MB CPU->GPU upload on pointerdown!
      renderer.tiles.cloneAssetToLiveGpu(target.assetId, liveAssetId);
      const firstDirty = session.addPoint(startPx.px, startPx.py);
      if (firstDirty) {
        renderer.tiles.updateLiveRgbaRegion(liveAssetId, session.workData, session.width, session.height, firstDirty);
      }

      const workingDoc = updateLayerById(activeDoc, target.id, (l) => ({ ...l, assetId: liveAssetId }));
      previewDocChange(() => workingDoc);
      renderer.renderViewport(workingDoc, camera, viewportSizeRef.current.w, viewportSizeRef.current.h);

      const label =
        tool === 'heal'
          ? 'Spot Heal'
          : tool === 'clone'
            ? 'Clone Stamp'
            : blurBrushMode === 'sharpen'
              ? 'Sharpen Brush'
              : 'Blur Brush';

      activeRetouchRef.current = {
        session,
        layerId: target.id,
        liveAssetId,
        label,
        transform: target.transform,
        docSnapshot: workingDoc,
        cw: editable.width,
        ch: editable.height,
        cloneDeltaDoc,
      };
    },
    [
      activeDoc,
      rendererRef,
      cloneSource,
      blurBrushMode,
      retouchSize,
      retouchStrength,
      selection,
      camera,
      viewportSizeRef,
      previewDocChange,
      showToast,
    ]
  );

  const moveRetouchStroke = useCallback(
    (docX: number, docY: number) => {
      const st = activeRetouchRef.current;
      const renderer = rendererRef.current;
      if (!st || !renderer) return;
      const pt = docToLayerPx(docX, docY, st.transform, st.cw, st.ch);
      const dirty = st.session.addPoint(pt.px, pt.py);
      if (dirty) {
        renderer.tiles.updateLiveRgbaRegion(
          st.liveAssetId,
          st.session.workData,
          st.session.width,
          st.session.height,
          dirty
        );
        renderer.renderViewport(st.docSnapshot, camera, viewportSizeRef.current.w, viewportSizeRef.current.h);
      }
    },
    [rendererRef, camera, viewportSizeRef]
  );

  const endRetouchStroke = useCallback(() => {
    const st = activeRetouchRef.current;
    const renderer = rendererRef.current;
    if (!st || !renderer) return;
    activeRetouchRef.current = null;
    setLiveCloneSample(null);

    const finalAssetId = `${makeId('px')}.png`;
    renderer.tiles.promoteLiveRgbaAsset(
      st.liveAssetId,
      finalAssetId,
      st.session.workData,
      st.session.width,
      st.session.height
    );
    markAssetForSave(renderer, finalAssetId);
    commitDocChange(st.label, (d) =>
      updateLayerById(d, st.layerId, (l) => ({ ...l, assetId: finalAssetId }))
    );
    onAssetThumbBump();
  }, [rendererRef, commitDocChange, onAssetThumbBump]);

  // --- Pen Tool Handlers ---
  const penPointerDown = useCallback(
    (docX: number, docY: number, zoom: number) => {
      if (penClosed) {
        // Start a brand-new path if previous one was closed
        setPenClosed(false);
        setPenPoints([{ x: docX, y: docY, inX: docX, inY: docY, outX: docX, outY: docY }]);
        penDraggingAnchorRef.current = true;
        return;
      }

      if (penPoints.length >= 3) {
        const first = penPoints[0];
        const distScreen = Math.hypot(docX - first.x, docY - first.y) * zoom;
        if (distScreen <= 12) {
          setPenClosed(true);
          penDraggingAnchorRef.current = false;
          return;
        }
      }

      setPenPoints((prev) => [
        ...prev,
        { x: docX, y: docY, inX: docX, inY: docY, outX: docX, outY: docY },
      ]);
      penDraggingAnchorRef.current = true;
    },
    [penClosed, penPoints]
  );

  const penPointerMove = useCallback((docX: number, docY: number) => {
    if (!penDraggingAnchorRef.current) return;
    setPenPoints((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const last = copy[copy.length - 1];
      const dx = docX - last.x;
      const dy = docY - last.y;
      copy[copy.length - 1] = {
        ...last,
        outX: last.x + dx,
        outY: last.y + dy,
        inX: last.x - dx,
        inY: last.y - dy,
      };
      return copy;
    });
  }, []);

  const penPointerUp = useCallback(() => {
    penDraggingAnchorRef.current = false;
  }, []);

  const penUndoLastPoint = useCallback(() => {
    setPenClosed(false);
    setPenPoints((prev) => prev.slice(0, -1));
  }, []);

  const penClear = useCallback(() => {
    setPenPoints([]);
    setPenClosed(false);
    penDraggingAnchorRef.current = false;
  }, []);

  const penCommitShape = useCallback(() => {
    if (!activeDoc || penPoints.length < 2) return;
    const layer = buildPenShapeLayer(penPoints, penClosed, {
      fillColor: foregroundColor,
      strokeColor: backgroundColor,
      strokeWidth: penStrokeWidth,
      fillEnabled: penFillEnabled,
    });
    if (!layer) return;
    commitDocChange('Draw Pen Path', (d) => insertLayerAboveSelected(d, layer));
    setPenPoints([]);
    setPenClosed(false);
    onSelectMoveTool();
  }, [
    activeDoc,
    penPoints,
    penClosed,
    foregroundColor,
    backgroundColor,
    penStrokeWidth,
    penFillEnabled,
    commitDocChange,
    onSelectMoveTool,
  ]);

  const penMakeSelection = useCallback(() => {
    if (!activeDoc || penPoints.length < 3) {
      showToast('Place at least 3 Pen points to turn into a selection');
      return;
    }
    const sel = penPathToSelection(activeDoc.width, activeDoc.height, penPoints, 0);
    onSetSelection(sel);
    setPenPoints([]);
    setPenClosed(false);
    showToast('Converted Pen path to selection');
  }, [activeDoc, penPoints, onSetSelection, showToast]);

  const penMakeMask = useCallback(() => {
    if (!activeDoc || !rendererRef.current || penPoints.length < 3) {
      showToast('Place at least 3 Pen points to create a mask');
      return;
    }
    const target = getSelectedLayer(activeDoc);
    if (!target || !isTransformableLayer(target)) {
      showToast('Select a photo, text, or shape layer to mask');
      return;
    }
    const sel = penPathToSelection(activeDoc.width, activeDoc.height, penPoints, 0);
    if (!sel) return;
    const maskCanvas = selectionToMaskCanvas(sel);
    const maskAssetId = `${makeId('mask')}.png`;
    rendererRef.current.tiles.registerMaskCanvas(maskAssetId, maskCanvas);
    markAssetForSave(rendererRef.current, maskAssetId);
    commitDocChange('Mask from Pen Path', (d) =>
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
    setPenPoints([]);
    setPenClosed(false);
    showToast('Created Layer Mask from Pen path');
  }, [activeDoc, rendererRef, penPoints, commitDocChange, showToast]);

  return {
    retouchSize,
    setRetouchSize,
    retouchStrength,
    setRetouchStrength,
    blurBrushMode,
    setBlurBrushMode,
    cloneSource,
    liveCloneSample,
    setCloneSourceAt,
    startRetouchStroke,
    moveRetouchStroke,
    endRetouchStroke,
    penPoints,
    penClosed,
    penFillEnabled,
    setPenFillEnabled,
    penStrokeWidth,
    setPenStrokeWidth,
    penPointerDown,
    penPointerMove,
    penPointerUp,
    penUndoLastPoint,
    penClear,
    penCommitShape,
    penMakeSelection,
    penMakeMask,
  };
}
