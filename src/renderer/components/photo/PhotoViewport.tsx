import React, { useEffect, useRef, useState } from 'react';
import {
  PhotoBezierPoint,
  PhotoDocument,
  PhotoLayer,
  PhotoLayerTransform,
  PhotoShapeKind,
  PhotoToolId,
} from '@shared/types/photo';
import { PhotoGpuRenderer, PhotoHistogramData } from './engine/PhotoGpuRenderer';
import { PhotoCamera } from './engine/photoMatrixUtils';
import { PhotoRulers } from './PhotoRulers';
import { PhotoTransformOverlay } from './PhotoTransformOverlay';
import { PhotoCropOverlay } from './PhotoCropOverlay';
import { PhotoTextEditOverlay } from './PhotoTextEditOverlay';
import { PhotoSelectionOverlay } from './PhotoSelectionOverlay';
import { PhotoPenOverlay } from './PhotoPenOverlay';
import { CropDraftState } from './PhotoOptionsBar';
import { PhotoSelectionMask, SelectionCombineMode } from './engine/photoSelectionEngine';
import { getSelectedLayer, isTransformableLayer } from './state/photoLayerOps';

interface PhotoViewportProps {
  doc: PhotoDocument;
  camera: PhotoCamera;
  activeTool: PhotoToolId;
  activeShapeKind: PhotoShapeKind;
  editingTextLayerId: string | null;
  fontTick: number;
  spacePanning: boolean;
  showRulers: boolean;
  autoSelect: boolean;
  showTransformControls: boolean;
  cropDraft: CropDraftState | null;
  rendererRef: React.MutableRefObject<PhotoGpuRenderer | null>;
  onCameraChange: (cam: PhotoCamera) => void;
  onViewportSize: (w: number, h: number) => void;
  onSelectLayer: (layerId: string | null) => void;
  onPreviewTransform: (layerId: string, patch: Partial<PhotoLayerTransform>) => void;
  onScaleTextFontSize?: (layerId: string, fontSize: number, x: number, y: number) => void;
  onCommitTransform: (label: string) => void;
  onSampleColor: (hex: string, rgb: [number, number, number]) => void;
  onAssetsLoaded: () => void;
  onHistogramUpdate: (h: PhotoHistogramData) => void;
  onChangeCrop: (patch: Partial<CropDraftState>) => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onCreateTextAt: (docX: number, docY: number) => void;
  onStartEditText: (layer: PhotoLayer) => void;
  onChangeTextValue: (layerId: string, text: string) => void;
  onFinishEditText: () => void;
  onCreateShapeBounds: (bounds: { x: number; y: number; width: number; height: number }) => void;
  onDragGradientAngle: (angleDeg: number, commit: boolean) => void;
  // Selection & Brush/Eraser Wave 2B props
  selection: PhotoSelectionMask | null;
  marqueeShape: 'rect' | 'ellipse';
  brushSize: number;
  onApplyMarquee: (rect: { x: number; y: number; w: number; h: number }, modeOverride?: SelectionCombineMode) => void;
  onApplyLasso: (pts: Array<{ x: number; y: number }>, modeOverride?: SelectionCombineMode) => void;
  onApplyMagicWand: (docX: number, docY: number, modeOverride?: SelectionCombineMode) => void;
  onStartBrush: (docX: number, docY: number, mode: 'brush' | 'eraser') => void;
  onMoveBrush: (docX: number, docY: number) => void;
  onEndBrush: () => void;
  // Retouch & Pen Wave 2C props
  retouchSize: number;
  cloneSource: { x: number; y: number } | null;
  liveCloneSample: { x: number; y: number } | null;
  onSetCloneSource: (docX: number, docY: number) => void;
  onStartRetouch: (docX: number, docY: number, tool: 'heal' | 'clone' | 'blur') => void;
  onMoveRetouch: (docX: number, docY: number) => void;
  onEndRetouch: () => void;
  penPoints: PhotoBezierPoint[];
  penClosed: boolean;
  onPenPointerDown: (docX: number, docY: number, zoom: number) => void;
  onPenPointerMove: (docX: number, docY: number) => void;
  onPenPointerUp: () => void;
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

export const PhotoViewport: React.FC<PhotoViewportProps> = ({
  doc,
  camera,
  activeTool,
  activeShapeKind,
  editingTextLayerId,
  fontTick,
  spacePanning,
  showRulers,
  autoSelect,
  showTransformControls,
  cropDraft,
  rendererRef,
  onCameraChange,
  onViewportSize,
  onSelectLayer,
  onPreviewTransform,
  onScaleTextFontSize,
  onCommitTransform,
  onSampleColor,
  onAssetsLoaded,
  onHistogramUpdate,
  onChangeCrop,
  onApplyCrop,
  onCancelCrop,
  onCreateTextAt,
  onStartEditText,
  onChangeTextValue,
  onFinishEditText,
  onCreateShapeBounds,
  onDragGradientAngle,
  selection,
  marqueeShape,
  brushSize,
  onApplyMarquee,
  onApplyLasso,
  onApplyMagicWand,
  onStartBrush,
  onMoveBrush,
  onEndBrush,
  retouchSize,
  cloneSource,
  liveCloneSample,
  onSetCloneSource,
  onStartRetouch,
  onMoveRetouch,
  onEndRetouch,
  penPoints,
  penClosed,
  onPenPointerDown,
  onPenPointerMove,
  onPenPointerUp,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const brushCursorRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 800, h: 600 });
  const [cursorDocPos, setCursorDocPos] = useState<{ x: number; y: number } | null>(null);
  const [assetTick, setAssetTick] = useState(0);
  const [shapeGhost, setShapeGhost] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [gradGuide, setGradGuide] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [marqueeDraft, setMarqueeDraft] = useState<{ x: number; y: number; w: number; h: number; shape: 'rect' | 'ellipse' } | null>(null);
  const [lassoDraft, setLassoDraft] = useState<Array<{ x: number; y: number }> | null>(null);

  const panDragRef = useRef<{ startX: number; startY: number; origPanX: number; origPanY: number } | null>(null);
  const drawDragRef = useRef<{
    kind: 'shape' | 'gradient' | 'marquee' | 'lasso' | 'brush' | 'eraser' | 'heal' | 'clone' | 'blur' | 'pen';
    startDocX: number;
    startDocY: number;
    lastAngle: number;
    modeOverride?: SelectionCombineMode;
    lassoPts?: Array<{ x: number; y: number }>;
  } | null>(null);
  const strokeRafRef = useRef<number | null>(null);
  const pendingStrokeRef = useRef<{ kind: 'brush' | 'retouch'; docX: number; docY: number } | null>(null);
  const histTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new PhotoGpuRenderer(canvas);
    rendererRef.current = renderer;
    return () => {
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [rendererRef]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setStageSize({ w, h });
      onViewportSize(w, h);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onViewportSize]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const neededAssets = doc.layers
      .filter((l) => l.kind === 'image' && l.assetId && !l.assetId.startsWith('__live_') && !renderer.tiles.get(l.assetId))
      .map((l) => l.assetId!);
    const neededMasks = doc.layers
      .filter(
        (l) =>
          l.mask?.shape === 'painted' &&
          l.mask.assetId &&
          !l.mask.assetId.startsWith('__live_') &&
          !renderer.tiles.getMaskTexture(l.mask.assetId)
      )
      .map((l) => l.mask!.assetId!);
    if (neededAssets.length === 0 && neededMasks.length === 0) return;

    let alive = true;
    Promise.all([
      ...neededAssets.map((id) => renderer.tiles.ensureLoaded(id)),
      ...neededMasks.map((id) => renderer.tiles.ensureMaskLoaded(id)),
    ]).then(() => {
      if (alive) {
        setAssetTick((t) => t + 1);
        onAssetsLoaded();
      }
    });
    return () => {
      alive = false;
    };
  }, [doc.layers, rendererRef, onAssetsLoaded]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    if (!renderer || !canvas || stageSize.w < 1 || stageSize.h < 1) return;

    renderer.fontTick = fontTick;
    renderer.hiddenLayerId = editingTextLayerId;
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.max(1, Math.round(stageSize.w * dpr));
    const targetH = Math.max(1, Math.round(stageSize.h * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const rafId = requestAnimationFrame(() => {
      renderer.renderViewport(doc, camera, stageSize.w, stageSize.h);
    });

    if (histTimerRef.current) window.clearTimeout(histTimerRef.current);
    histTimerRef.current = window.setTimeout(() => {
      if (rendererRef.current && !drawDragRef.current) {
        onHistogramUpdate(rendererRef.current.computeHistogram(doc));
      }
    }, 220);

    return () => cancelAnimationFrame(rafId);
  }, [doc, camera, stageSize, assetTick, fontTick, editingTextLayerId, rendererRef, onHistogramUpdate]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) < 1) {
        const factor = Math.exp(-e.deltaY * 0.0022);
        const nextZoom = Math.max(0.05, Math.min(32, camera.zoom * factor));
        const docX = (sx - camera.panX) / camera.zoom;
        const docY = (sy - camera.panY) / camera.zoom;
        onCameraChange({
          zoom: nextZoom,
          panX: sx - docX * nextZoom,
          panY: sy - docY * nextZoom,
        });
      } else {
        onCameraChange({
          ...camera,
          panX: camera.panX - e.deltaX,
          panY: camera.panY - e.deltaY,
        });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [camera, onCameraChange]);

  const effectiveTool = spacePanning ? 'hand' : activeTool;
  const selectedLayer = getSelectedLayer(doc);
  const editingTextLayer = editingTextLayerId
    ? doc.layers.find((l) => l.id === editingTextLayerId) || null
    : null;

  const handlePointerDown = (e: React.PointerEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const docX = (sx - camera.panX) / camera.zoom;
    const docY = (sy - camera.panY) / camera.zoom;

    if (e.button === 1 || effectiveTool === 'hand') {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origPanX: camera.panX,
        origPanY: camera.panY,
      };
      return;
    }

    // Clicking outside the inline text box commits editing cleanly
    if (editingTextLayerId) {
      e.preventDefault();
      e.stopPropagation();
      onFinishEditText();
      // If clicking empty space outside all layers, clear selection too
      const hitAny = doc.layers.find((l) => {
        if (!l.visible || !isTransformableLayer(l)) return false;
        const { x, y, width, height } = l.transform;
        return docX >= x && docX <= x + width && docY >= y && docY <= y + height;
      });
      if (!hitAny) onSelectLayer(null);
      return;
    }

    if (effectiveTool === 'zoom') {
      const mult = e.altKey ? 0.72 : 1.38;
      const nextZoom = Math.max(0.05, Math.min(32, camera.zoom * mult));
      onCameraChange({ zoom: nextZoom, panX: sx - docX * nextZoom, panY: sy - docY * nextZoom });
      return;
    }

    if (effectiveTool === 'eyedropper' && rendererRef.current) {
      const rgb = rendererRef.current.samplePixel(sx, sy);
      if (rgb) onSampleColor(rgbToHex(rgb[0], rgb[1], rgb[2]), rgb);
      return;
    }

    if (effectiveTool === 'type') {
      // Prevent default stage focus so the newly mounted inline text editor keeps focus cleanly
      e.preventDefault();
      e.stopPropagation();
      const hitText = doc.layers.find((l) => {
        if (!l.visible || l.kind !== 'text') return false;
        const { x, y, width, height } = l.transform;
        return docX >= x && docX <= x + width && docY >= y && docY <= y + height;
      });
      if (hitText) {
        onSelectLayer(hitText.id);
        onStartEditText(hitText);
      } else {
        onCreateTextAt(docX, docY);
      }
      return;
    }

    if (effectiveTool === 'wand') {
      e.preventDefault();
      const modeOverride: SelectionCombineMode | undefined = e.shiftKey
        ? 'add'
        : e.altKey
          ? 'subtract'
          : undefined;
      onApplyMagicWand(docX, docY, modeOverride);
      return;
    }

    if (effectiveTool === 'marquee' || effectiveTool === 'lasso') {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const modeOverride: SelectionCombineMode | undefined = e.shiftKey
        ? 'add'
        : e.altKey
          ? 'subtract'
          : undefined;
      drawDragRef.current = {
        kind: effectiveTool,
        startDocX: docX,
        startDocY: docY,
        lastAngle: 0,
        modeOverride,
        lassoPts: effectiveTool === 'lasso' ? [{ x: docX, y: docY }] : undefined,
      };
      if (effectiveTool === 'marquee') {
        setMarqueeDraft({ x: docX, y: docY, w: 0, h: 0, shape: marqueeShape });
      } else {
        setLassoDraft([{ x: docX, y: docY }]);
      }
      return;
    }

    if (effectiveTool === 'brush' || effectiveTool === 'eraser') {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      drawDragRef.current = {
        kind: effectiveTool,
        startDocX: docX,
        startDocY: docY,
        lastAngle: 0,
      };
      onStartBrush(docX, docY, effectiveTool);
      return;
    }

    if (effectiveTool === 'heal' || effectiveTool === 'clone' || effectiveTool === 'blur') {
      e.preventDefault();
      if (effectiveTool === 'clone' && e.altKey) {
        onSetCloneSource(docX, docY);
        return;
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      drawDragRef.current = {
        kind: effectiveTool,
        startDocX: docX,
        startDocY: docY,
        lastAngle: 0,
      };
      onStartRetouch(docX, docY, effectiveTool);
      return;
    }

    if (effectiveTool === 'pen') {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      drawDragRef.current = {
        kind: 'pen',
        startDocX: docX,
        startDocY: docY,
        lastAngle: 0,
      };
      onPenPointerDown(docX, docY, camera.zoom);
      return;
    }

    if (effectiveTool === 'shape' || effectiveTool === 'gradient') {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      drawDragRef.current = {
        kind: effectiveTool,
        startDocX: docX,
        startDocY: docY,
        lastAngle: 180,
      };
      if (effectiveTool === 'shape') {
        setShapeGhost({ x: docX, y: docY, w: 0, h: 0 });
      } else {
        setGradGuide({ x0: sx, y0: sy, x1: sx, y1: sy });
      }
      return;
    }

    if (effectiveTool === 'move') {
      if (autoSelect) {
        const hit = doc.layers.find((l) => {
          if (!l.visible || !isTransformableLayer(l)) return false;
          const { x, y, width, height } = l.transform;
          return docX >= x && docX <= x + width && docY >= y && docY <= y + height;
        });
        onSelectLayer(hit ? hit.id : null);
      } else {
        // Clicking empty pasteboard outside the selected layer deselects cleanly
        onSelectLayer(null);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) {
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const docX = (sx - camera.panX) / camera.zoom;
      const docY = (sy - camera.panY) / camera.zoom;

      // Update brush cursor directly in DOM (ZERO React re-renders per mouse move!)
      if (brushCursorRef.current) {
        brushCursorRef.current.style.opacity = '1';
        brushCursorRef.current.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
      }

      const activeKind = drawDragRef.current?.kind;
      const isLiveStroke =
        activeKind === 'brush' ||
        activeKind === 'eraser' ||
        activeKind === 'heal' ||
        activeKind === 'clone' ||
        activeKind === 'blur';

      // Skip React state updates for rulers during active painting strokes so React never re-renders mid-stroke!
      if (!isLiveStroke && (showRulers || effectiveTool === 'pen')) {
        setCursorDocPos({ x: docX, y: docY });
      }

      if (effectiveTool === 'eyedropper' && e.buttons === 1 && rendererRef.current) {
        const rgb = rendererRef.current.samplePixel(sx, sy);
        if (rgb) onSampleColor(rgbToHex(rgb[0], rgb[1], rgb[2]), rgb);
      }

      if (drawDragRef.current) {
        const d = drawDragRef.current;
        if (d.kind === 'brush' || d.kind === 'eraser' || d.kind === 'heal' || d.kind === 'clone' || d.kind === 'blur') {
          // Coalesce high-frequency pointermove events to 1 update per display frame (locked 60fps!)
          const mode = d.kind === 'brush' || d.kind === 'eraser' ? 'brush' : 'retouch';
          pendingStrokeRef.current = { kind: mode, docX, docY };
          if (strokeRafRef.current === null) {
            strokeRafRef.current = requestAnimationFrame(() => {
              strokeRafRef.current = null;
              const pending = pendingStrokeRef.current;
              pendingStrokeRef.current = null;
              if (!pending) return;
              if (pending.kind === 'brush') onMoveBrush(pending.docX, pending.docY);
              else onMoveRetouch(pending.docX, pending.docY);
            });
          }
        } else if (d.kind === 'pen') {
          onPenPointerMove(docX, docY);
        } else if (d.kind === 'marquee') {
          let w = docX - d.startDocX;
          let h = docY - d.startDocY;
          if (e.shiftKey && !d.modeOverride) {
            const side = Math.max(Math.abs(w), Math.abs(h));
            w = Math.sign(w || 1) * side;
            h = Math.sign(h || 1) * side;
          }
          setMarqueeDraft({
            x: w < 0 ? d.startDocX + w : d.startDocX,
            y: h < 0 ? d.startDocY + h : d.startDocY,
            w: Math.abs(w),
            h: Math.abs(h),
            shape: marqueeShape,
          });
        } else if (d.kind === 'lasso' && d.lassoPts) {
          const prev = d.lassoPts[d.lassoPts.length - 1];
          if (!prev || Math.hypot(docX - prev.x, docY - prev.y) >= 2 / Math.max(0.1, camera.zoom)) {
            d.lassoPts.push({ x: docX, y: docY });
            setLassoDraft([...d.lassoPts]);
          }
        } else if (d.kind === 'shape') {
          let w = docX - d.startDocX;
          let h = docY - d.startDocY;
          if (e.shiftKey) {
            const side = Math.max(Math.abs(w), Math.abs(h));
            w = Math.sign(w || 1) * side;
            h = Math.sign(h || 1) * side;
          }
          setShapeGhost({
            x: w < 0 ? d.startDocX + w : d.startDocX,
            y: h < 0 ? d.startDocY + h : d.startDocY,
            w: Math.abs(w),
            h: Math.abs(h),
          });
        } else {
          const sx0 = camera.panX + d.startDocX * camera.zoom;
          const sy0 = camera.panY + d.startDocY * camera.zoom;
          setGradGuide({ x0: sx0, y0: sy0, x1: sx, y1: sy });
          const rawDeg = (Math.atan2(docY - d.startDocY, docX - d.startDocX) * 180) / Math.PI + 90;
          const angle = Math.round(((rawDeg % 360) + 360) % 360);
          d.lastAngle = angle;
          onDragGradientAngle(angle, false);
        }
      }
    }

    if (panDragRef.current) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      onCameraChange({
        ...camera,
        panX: panDragRef.current.origPanX + dx,
        panY: panDragRef.current.origPanY + dy,
      });
    }
  };

  const handlePointerUp = () => {
    panDragRef.current = null;
    if (strokeRafRef.current !== null) {
      cancelAnimationFrame(strokeRafRef.current);
      strokeRafRef.current = null;
      const pending = pendingStrokeRef.current;
      pendingStrokeRef.current = null;
      if (pending) {
        if (pending.kind === 'brush') onMoveBrush(pending.docX, pending.docY);
        else onMoveRetouch(pending.docX, pending.docY);
      }
    }
    if (drawDragRef.current) {
      const d = drawDragRef.current;
      drawDragRef.current = null;
      if (d.kind === 'brush' || d.kind === 'eraser') {
        onEndBrush();
      } else if (d.kind === 'heal' || d.kind === 'clone' || d.kind === 'blur') {
        onEndRetouch();
      } else if (d.kind === 'pen') {
        onPenPointerUp();
      } else if (d.kind === 'marquee') {
        if (marqueeDraft && marqueeDraft.w >= 2 && marqueeDraft.h >= 2) {
          onApplyMarquee({ x: marqueeDraft.x, y: marqueeDraft.y, w: marqueeDraft.w, h: marqueeDraft.h }, d.modeOverride);
        } else if (!d.modeOverride) {
          onApplyMarquee({ x: 0, y: 0, w: 0, h: 0 }, 'replace');
        }
        setMarqueeDraft(null);
      } else if (d.kind === 'lasso') {
        if (d.lassoPts && d.lassoPts.length >= 3) {
          onApplyLasso(d.lassoPts, d.modeOverride);
        }
        setLassoDraft(null);
      } else if (d.kind === 'shape' && shapeGhost) {
        const w = shapeGhost.w < 6 ? Math.round(doc.width * 0.22) : Math.round(shapeGhost.w);
        const h =
          shapeGhost.h < 6
            ? activeShapeKind === 'line'
              ? 12
              : Math.round(doc.width * 0.22)
            : Math.round(shapeGhost.h);
        onCreateShapeBounds({
          x: Math.round(shapeGhost.x),
          y: Math.round(shapeGhost.y),
          width: Math.max(8, w),
          height: Math.max(8, h),
        });
        setShapeGhost(null);
      } else if (d.kind === 'gradient') {
        onDragGradientAngle(d.lastAngle, true);
        setGradGuide(null);
      }
    }
  };

  const cursorClass =
    effectiveTool === 'hand'
      ? panDragRef.current
        ? 'cursor-grabbing'
        : 'cursor-grab'
      : effectiveTool === 'zoom'
        ? 'cursor-zoom-in'
        : effectiveTool === 'type'
          ? 'cursor-text'
          : effectiveTool === 'brush' ||
              effectiveTool === 'eraser' ||
              effectiveTool === 'heal' ||
              effectiveTool === 'clone' ||
              effectiveTool === 'blur'
            ? 'cursor-none'
            : effectiveTool === 'eyedropper' ||
                effectiveTool === 'shape' ||
                effectiveTool === 'gradient' ||
                effectiveTool === 'marquee' ||
                effectiveTool === 'lasso' ||
                effectiveTool === 'wand' ||
                effectiveTool === 'pen'
              ? 'cursor-crosshair'
              : 'cursor-default';

  const isCircleBrushTool =
    effectiveTool === 'brush' ||
    effectiveTool === 'eraser' ||
    effectiveTool === 'heal' ||
    effectiveTool === 'clone' ||
    effectiveTool === 'blur';
  const activeCursorDiameter =
    (effectiveTool === 'brush' || effectiveTool === 'eraser' ? brushSize : retouchSize) * camera.zoom;
  const cloneMarker = liveCloneSample || (effectiveTool === 'clone' ? cloneSource : null);
  const nearCloseFirst =
    effectiveTool === 'pen' &&
    !penClosed &&
    penPoints.length >= 3 &&
    cursorDocPos !== null &&
    Math.hypot(cursorDocPos.x - penPoints[0].x, cursorDocPos.y - penPoints[0].y) * camera.zoom <= 12;

  return (
    <div className="relative flex-1 min-w-0 min-h-0 bg-[#1b1b1e] overflow-hidden">
      {showRulers && (
        <PhotoRulers
          camera={camera}
          viewWidth={stageSize.w}
          viewHeight={stageSize.h}
          cursorDocPos={cursorDocPos}
        />
      )}

      <div
        ref={stageRef}
        data-photo-stage="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          panDragRef.current = null;
          setCursorDocPos(null);
          if (brushCursorRef.current) {
            brushCursorRef.current.style.opacity = '0';
          }
        }}
        style={{
          left: showRulers ? 22 : 0,
          top: showRulers ? 22 : 0,
        }}
        className={`absolute right-0 bottom-0 overflow-hidden ${cursorClass}`}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        <div
          style={{
            left: camera.panX,
            top: camera.panY,
            width: doc.width * camera.zoom,
            height: doc.height * camera.zoom,
          }}
          className="pointer-events-none absolute shadow-[0_12px_40px_rgba(0,0,0,0.55)] ring-1 ring-white/[0.06]"
        />

        <PhotoSelectionOverlay
          selection={selection}
          marqueeDraft={marqueeDraft}
          lassoDraft={lassoDraft}
          camera={camera}
          stageWidth={stageSize.w}
          stageHeight={stageSize.h}
        />

        {/* Cubic Bezier Pen Path Overlay */}
        {effectiveTool === 'pen' && penPoints.length > 0 && (
          <PhotoPenOverlay
            points={penPoints}
            closed={penClosed}
            cursorDocPos={cursorDocPos}
            nearCloseFirst={nearCloseFirst}
            camera={camera}
          />
        )}

        {/* Clone Stamp Source Crosshair */}
        {cloneMarker && effectiveTool === 'clone' && (
          <div
            style={{
              left: camera.panX + cloneMarker.x * camera.zoom,
              top: camera.panY + cloneMarker.y * camera.zoom,
            }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 z-30 flex items-center justify-center"
          >
            <span className="absolute w-5 h-px bg-white shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
            <span className="absolute h-5 w-px bg-white shadow-[0_0_2px_rgba(0,0,0,0.9)]" />
            <span className="w-2.5 h-2.5 rounded-full border border-[#baa4eb] bg-black/25" />
          </div>
        )}

        {/* Crisp live Brush / Eraser / Heal / Clone / Blur cursor updated directly via DOM ref (0 React re-renders) */}
        {isCircleBrushTool && (
          <div
            ref={brushCursorRef}
            style={{
              left: 0,
              top: 0,
              opacity: 0,
              width: Math.max(6, activeCursorDiameter),
              height: Math.max(6, activeCursorDiameter),
            }}
            className="pointer-events-none absolute rounded-full border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.65)] z-30 will-change-transform"
          />
        )}

        {/* Shape drag preview ghost */}
        {shapeGhost && (
          <div
            style={{
              left: camera.panX + shapeGhost.x * camera.zoom,
              top: camera.panY + shapeGhost.y * camera.zoom,
              width: Math.max(2, shapeGhost.w * camera.zoom),
              height: Math.max(2, shapeGhost.h * camera.zoom),
              borderRadius: activeShapeKind === 'ellipse' ? '9999px' : '4px',
            }}
            className="pointer-events-none absolute border border-[#baa4eb] bg-[#8f74c9]/20 z-20"
          />
        )}

        {/* Gradient drag direction line */}
        {gradGuide && (
          <svg className="pointer-events-none absolute inset-0 w-full h-full z-20">
            <line
              x1={gradGuide.x0}
              y1={gradGuide.y0}
              x2={gradGuide.x1}
              y2={gradGuide.y1}
              stroke="#baa4eb"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <circle cx={gradGuide.x0} cy={gradGuide.y0} r="4" fill="#ffffff" stroke="#8f74c9" strokeWidth="1.5" />
            <circle cx={gradGuide.x1} cy={gradGuide.y1} r="4" fill="#8f74c9" stroke="#ffffff" strokeWidth="1.5" />
          </svg>
        )}

        {editingTextLayer && (
          <PhotoTextEditOverlay
            layer={editingTextLayer}
            camera={camera}
            onChangeText={(txt) => onChangeTextValue(editingTextLayer.id, txt)}
            onCommit={onFinishEditText}
          />
        )}

        {effectiveTool === 'move' && showTransformControls && selectedLayer && !editingTextLayer && (
          <PhotoTransformOverlay
            layer={selectedLayer}
            docWidth={doc.width}
            docHeight={doc.height}
            camera={camera}
            onTrySelectHigherLayer={
              autoSelect
                ? (docX, docY) => {
                    const selectedIdx = doc.layers.findIndex((l) => l.id === selectedLayer.id);
                    if (selectedIdx <= 0) return false;
                    // Check only layers stacked ABOVE the currently selected layer
                    for (let i = 0; i < selectedIdx; i++) {
                      const cand = doc.layers[i];
                      if (!cand.visible || !isTransformableLayer(cand)) continue;
                      const { x, y, width, height } = cand.transform;
                      if (docX >= x && docX <= x + width && docY >= y && docY <= y + height) {
                        onSelectLayer(cand.id);
                        return true;
                      }
                    }
                    return false;
                  }
                : undefined
            }
            onPreviewTransform={(patch) => onPreviewTransform(selectedLayer.id, patch)}
            onScaleTextFontSize={
              onScaleTextFontSize
                ? (fontSize, x, y) => onScaleTextFontSize(selectedLayer.id, fontSize, x, y)
                : undefined
            }
            onCommitTransform={onCommitTransform}
            onDoubleClickLayer={(l) => {
              if (l.kind === 'text') onStartEditText(l);
            }}
          />
        )}

        {activeTool === 'crop' && cropDraft && (
          <PhotoCropOverlay
            crop={cropDraft}
            docWidth={doc.width}
            docHeight={doc.height}
            camera={camera}
            onChangeCrop={onChangeCrop}
            onApply={onApplyCrop}
            onCancel={onCancelCrop}
          />
        )}
      </div>
    </div>
  );
};
