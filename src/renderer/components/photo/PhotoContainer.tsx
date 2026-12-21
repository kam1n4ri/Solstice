import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import {
  PhotoAdjustmentKind,
  PhotoDocument,
  PhotoExportFormat,
  PhotoGradientData,
  PhotoLayerEffects,
  PhotoSaveResult,
  PhotoShapeData,
  PhotoShapeKind,
  PhotoTextStyle,
  PhotoToolId,
} from '@shared/types/photo';
import { PhotoAiSubTool } from '@shared/types/photoAi';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import { PhotoGpuRenderer, PhotoHistogramData } from './engine/PhotoGpuRenderer';
import { PhotoCamera } from './engine/photoMatrixUtils';
import { measureTextLayerBounds } from './engine/photoTextMeasure';
import {
  createAdjustmentLayer,
  createDefaultEffects,
  createDefaultMask,
  createGradientLayer,
  createGroupLayer,
  createShapeLayer,
  createSolidLayer,
  createTextLayer,
} from './state/photoDefaults';
import {
  addEffectToLayer,
  addStyleEffectToLayer,
  applyPresetToLayer,
  EFFECT_LABELS,
  removeEffectFromLayer,
  removeStyleEffectFromLayer,
  resetEffectInStack,
  toggleEffectInStack,
} from './state/photoEffectOps';
import {
  alignLayerToCanvas,
  applyCropToDocument,
  deleteLayerById,
  duplicateLayerById,
  getSelectedLayer,
  insertLayerAboveSelected,
  patchActiveAdjustment,
  reorderLayer,
  updateLayerById,
  updateLayerTransform,
} from './state/photoLayerOps';
import { usePhotoWorkspace } from './state/usePhotoWorkspace';
import { usePhotoShortcuts } from './state/usePhotoShortcuts';
import { usePhotoFonts } from './state/usePhotoFonts';
import { usePhotoPixelTools } from './state/usePhotoPixelTools';
import { usePhotoRetouchAndPen } from './state/usePhotoRetouchAndPen';
import { usePhotoAiTools } from './state/usePhotoAiTools';
import { PhotoTabBar } from './PhotoTabBar';
import { CropDraftState, PhotoOptionsBar } from './PhotoOptionsBar';
import { PhotoToolRail } from './PhotoToolRail';
import { PhotoViewport } from './PhotoViewport';
import { InspectorTabId, PhotoInspector } from './PhotoInspector';
import { PhotoStartView } from './PhotoStartView';
import { PhotoNewCanvasModal } from './PhotoNewCanvasModal';
import { PhotoExportModal } from './PhotoExportModal';
import { PhotoAiCompareModal } from './PhotoAiCompareModal';
import './photoTheme.css';

function computeFitCamera(docW: number, docH: number, viewW: number, viewH: number): PhotoCamera {
  const pad = 54;
  const availW = Math.max(100, viewW - pad * 2);
  const availH = Math.max(100, viewH - pad * 2);
  const zoom = Math.min(1, availW / Math.max(1, docW), availH / Math.max(1, docH));
  return {
    zoom,
    panX: Math.round((viewW - docW * zoom) * 0.5),
    panY: Math.round((viewH - docH * zoom) * 0.5),
  };
}

export const PhotoContainer: React.FC = () => {
  const rendererRef = useRef<PhotoGpuRenderer | null>(null);
  const viewportSizeRef = useRef({ w: 900, h: 640 });
  const fittedDocsRef = useRef<Set<string>>(new Set());
  const activeDragGradIdRef = useRef<string | null>(null);

  const capturePreview = useCallback((doc: PhotoDocument) => {
    try {
      return rendererRef.current?.renderPreviewJpegBase64(doc, 480);
    } catch {
      return undefined;
    }
  }, []);

  const collectDocAssetIds = useCallback((doc: PhotoDocument): string[] => {
    const ids: string[] = [];
    for (const layer of doc.layers) {
      if (layer.assetId && !layer.assetId.startsWith('__live_')) ids.push(layer.assetId);
      if (layer.mask?.assetId && !layer.mask.assetId.startsWith('__live_')) {
        ids.push(layer.mask.assetId);
      }
    }
    return ids;
  }, []);

  const ensureAssetsPersisted = useCallback(
    async (doc: PhotoDocument) => {
      const tiles = rendererRef.current?.tiles;
      if (!tiles) return;
      await tiles.persistPendingAssets(collectDocAssetIds(doc));
    },
    [collectDocAssetIds]
  );

  const handleHistoryRestore = useCallback(
    (doc: PhotoDocument) => {
      rendererRef.current?.tiles.markInMemoryAssetsPending(collectDocAssetIds(doc));
    },
    [collectDocAssetIds]
  );

  const ws = usePhotoWorkspace(capturePreview, ensureAssetsPersisted, handleHistoryRestore);
  const { activeDoc, activeTab } = ws;
  const { fonts, fontTick } = usePhotoFonts();

  const [activeTool, setActiveTool] = useState<PhotoToolId>('move');
  const [activeShapeKind, setActiveShapeKind] = useState<PhotoShapeKind>('rect');
  const [activeGradientKind, setActiveGradientKind] = useState<'linear' | 'radial'>('linear');
  const [activeAiTool, setActiveAiTool] = useState<PhotoAiSubTool>('upscale');
  const [editingTextLayerId, setEditingTextLayerId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTabId>('properties');
  const [spacePanning, setSpacePanning] = useState(false);
  const [showRulers, setShowRulers] = useState(true);
  const [autoSelect, setAutoSelect] = useState(true);
  const [showTransformControls, setShowTransformControls] = useState(true);
  const [foregroundColor, setForegroundColor] = useState('#ececef');
  const [backgroundColor, setBackgroundColor] = useState('#18181b');
  const [sampledRgb, setSampledRgb] = useState<[number, number, number] | null>(null);
  const [sampledHex, setSampledHex] = useState<string | null>(null);
  const [histogram, setHistogram] = useState<PhotoHistogramData | null>(null);
  const [cameras, setCameras] = useState<Record<string, PhotoCamera>>({});
  const [cropDraft, setCropDraft] = useState<CropDraftState | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [, setThumbTick] = useState(0);

  const camera: PhotoCamera = activeDoc
    ? cameras[activeDoc.id] ||
      computeFitCamera(activeDoc.width, activeDoc.height, viewportSizeRef.current.w, viewportSizeRef.current.h)
    : { panX: 0, panY: 0, zoom: 1 };

  const setActiveCamera = useCallback(
    (cam: PhotoCamera) => {
      if (!activeDoc) return;
      setCameras((prev) => ({ ...prev, [activeDoc.id]: cam }));
    },
    [activeDoc]
  );

  const fitView = useCallback(() => {
    if (!activeDoc) return;
    setActiveCamera(
      computeFitCamera(activeDoc.width, activeDoc.height, viewportSizeRef.current.w, viewportSizeRef.current.h)
    );
  }, [activeDoc, setActiveCamera]);

  const fitViewForSize = useCallback(
    (docW: number, docH: number) => {
      setActiveCamera(
        computeFitCamera(docW, docH, viewportSizeRef.current.w, viewportSizeRef.current.h)
      );
    },
    [setActiveCamera]
  );

  const aiTools = usePhotoAiTools({
    activeDoc,
    rendererRef,
    ensureAssetsPersisted,
    commitDocChange: ws.commitDocChange,
    showToast: ws.showToast,
    fitViewForSize,
    onThumbsUpdated: () => setThumbTick((t) => t + 1),
  });

  const zoom100 = useCallback(() => {
    if (!activeDoc) return;
    const { w, h } = viewportSizeRef.current;
    setActiveCamera({
      zoom: 1,
      panX: Math.round((w - activeDoc.width) * 0.5),
      panY: Math.round((h - activeDoc.height) * 0.5),
    });
  }, [activeDoc, setActiveCamera]);

  const zoomStep = useCallback(
    (mult: number) => {
      if (!activeDoc) return;
      const { w, h } = viewportSizeRef.current;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const nextZoom = Math.max(0.05, Math.min(32, camera.zoom * mult));
      const docX = (cx - camera.panX) / camera.zoom;
      const docY = (cy - camera.panY) / camera.zoom;
      setActiveCamera({ zoom: nextZoom, panX: cx - docX * nextZoom, panY: cy - docY * nextZoom });
    },
    [activeDoc, camera, setActiveCamera]
  );

  // Auto-fit when a new document tab first opens
  useEffect(() => {
    if (!activeDoc || fittedDocsRef.current.has(activeDoc.id)) return;
    fittedDocsRef.current.add(activeDoc.id);
    setActiveCamera(
      computeFitCamera(activeDoc.width, activeDoc.height, viewportSizeRef.current.w, viewportSizeRef.current.h)
    );
  }, [activeDoc, setActiveCamera]);

  // Initialize crop draft whenever Crop tool is activated
  useEffect(() => {
    if (activeTool === 'crop' && activeDoc) {
      setCropDraft({
        x: 0,
        y: 0,
        width: activeDoc.width,
        height: activeDoc.height,
        straightenDeg: 0,
        aspect: 'free',
        showThirds: true,
      });
    } else {
      setCropDraft(null);
    }
  }, [activeTool, activeDoc?.id]);

  // Open initial file from URL params & listen for Hub file-open & close-flush events
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialPath = params.get('filePath') || params.get('file');
    if (initialPath) {
      void ws.openFile(initialPath);
    }
    const unOpen = window.solsticeAPI?.onOpenFileRequested?.((path) => {
      void ws.openFile(path);
    });
    const unClose = window.solsticeAPI?.onSaveAndCloseRequested?.(() => {
      ws.saveActiveTab().finally(() => window.solsticeAPI?.closeWindow(true));
    });
    return () => {
      unOpen?.();
      unClose?.();
    };
  }, []);

  // Native OS file drag-and-drop
  useTauriFileDrop({
    onDragChange: setIsDraggingFile,
    onDropPaths: (paths) => {
      for (const p of paths) {
        void ws.openFile(p);
      }
    },
  });

  const selectedLayer = getSelectedLayer(activeDoc);

  const pixelTools = usePhotoPixelTools({
    activeDoc,
    camera,
    viewportSizeRef,
    rendererRef,
    foregroundColor,
    previewDocChange: ws.previewDocChange,
    commitDocChange: ws.commitDocChange,
    showToast: ws.showToast,
    onAssetThumbBump: () => setThumbTick((t) => t + 1),
  });

  const retouchAndPen = usePhotoRetouchAndPen({
    activeDoc,
    camera,
    viewportSizeRef,
    rendererRef,
    selection: pixelTools.selection,
    foregroundColor,
    backgroundColor,
    previewDocChange: ws.previewDocChange,
    commitDocChange: ws.commitDocChange,
    onSetSelection: pixelTools.setSelection,
    onSelectMoveTool: () => setActiveTool('move'),
    showToast: ws.showToast,
    onAssetThumbBump: () => setThumbTick((t) => t + 1),
  });

  usePhotoShortcuts({
    activeTool,
    setActiveTool,
    setSpacePanning,
    onUndo: ws.undo,
    onRedo: ws.redo,
    onSave: () => void ws.saveActiveTab(),
    onOpen: () => void ws.openFile(),
    onNewCanvas: () => setShowNewModal(true),
    onExport: () => activeDoc && setShowExportModal(true),
    onFitView: fitView,
    onZoom100: zoom100,
    onZoomStep: zoomStep,
    onToggleRulers: () => setShowRulers((v) => !v),
    onSwapColors: () => {
      setForegroundColor(backgroundColor);
      setBackgroundColor(foregroundColor);
    },
    onResetColors: () => {
      setForegroundColor('#ffffff');
      setBackgroundColor('#000000');
    },
    onSetLayerOpacity: (pct) => {
      if (!selectedLayer) return;
      ws.commitDocChange(`Layer Opacity ${pct}%`, (d) =>
        updateLayerById(d, selectedLayer.id, (l) => ({ ...l, opacity: pct }))
      );
    },
    onNudgeLayer: (dx, dy) => {
      if (!selectedLayer || selectedLayer.locked) return;
      ws.commitDocChange('Nudge Layer', (d) =>
        updateLayerTransform(d, selectedLayer.id, {
          x: selectedLayer.transform.x + dx,
          y: selectedLayer.transform.y + dy,
        })
      );
    },
    onDeleteSelectedLayer: () => {
      if (pixelTools.selection) {
        void pixelTools.clearSelectedPixels();
        return;
      }
      if (!selectedLayer) return;
      ws.commitDocChange(`Delete ${selectedLayer.name}`, (d) => deleteLayerById(d, selectedLayer.id));
    },
    onSelectAll: pixelTools.selectAll,
    onDeselect: pixelTools.deselect,
    onInvertSelection: pixelTools.invertSelection,
    onDuplicateSelection: () => void pixelTools.duplicateSelectionToLayer(),
    onStepBrushSize: (delta) => {
      if (activeTool === 'heal' || activeTool === 'clone' || activeTool === 'blur') {
        retouchAndPen.setRetouchSize((s) => Math.max(4, Math.min(300, s + delta)));
      } else {
        pixelTools.setBrushSize((s) => Math.max(2, Math.min(400, s + delta)));
      }
    },
    hasSelection: Boolean(pixelTools.selection),
    hasPenDraft: activeTool === 'pen' && retouchAndPen.penPoints.length > 0,
    onPenCommit: retouchAndPen.penCommitShape,
    onPenUndoPoint: retouchAndPen.penUndoLastPoint,
    onPenCancel: retouchAndPen.penClear,
  });

  const handleSelectLayer = (id: string | null) => {
    ws.previewDocChange((d) => ({ ...d, selectedLayerId: id }));
    if (!id || !activeDoc) return;
    const target = activeDoc.layers.find((l) => l.id === id);
    if (!target) return;
    if (target.kind === 'adjustment') {
      setInspectorTab('effects');
    } else if (inspectorTab === 'effects') {
      setInspectorTab('properties');
    }
  };

  const handleUpdateText = (layerId: string, patch: Partial<PhotoTextStyle>, commit = false) => {
    const metricsChanged =
      patch.text !== undefined ||
      patch.fontFamily !== undefined ||
      patch.fontWeight !== undefined ||
      patch.italic !== undefined ||
      patch.fontSize !== undefined ||
      patch.lineHeight !== undefined ||
      patch.letterSpacing !== undefined;

    ws.previewDocChange((d) =>
      updateLayerById(d, layerId, (l) => {
        if (!l.textData) return l;
        const nextText = { ...l.textData, ...patch };
        const nextName =
          patch.text !== undefined
            ? patch.text.split('\n')[0].trim().slice(0, 28) || 'Text Layer'
            : l.name;
        const nextTransform = metricsChanged
          ? { ...l.transform, ...measureTextLayerBounds(nextText) }
          : l.transform;
        return { ...l, name: nextName, textData: nextText, transform: nextTransform };
      })
    );
    if (commit) ws.pushCurrentSnapshot('Edit Text');
  };

  const handleScaleTextFontSize = (layerId: string, fontSize: number, x: number, y: number) => {
    ws.previewDocChange((d) =>
      updateLayerById(d, layerId, (l) => {
        if (!l.textData) return l;
        const nextText = { ...l.textData, fontSize };
        const bounds = measureTextLayerBounds(nextText);
        return {
          ...l,
          textData: nextText,
          transform: { ...l.transform, x, y, width: bounds.width, height: bounds.height },
        };
      })
    );
  };

  const handleUpdateShape = (layerId: string, patch: Partial<PhotoShapeData>, commit = false) => {
    ws.previewDocChange((d) =>
      updateLayerById(d, layerId, (l) =>
        l.shapeData ? { ...l, shapeData: { ...l.shapeData, ...patch } } : l
      )
    );
    if (commit) ws.pushCurrentSnapshot('Edit Shape');
  };

  const handleUpdateGradient = (layerId: string, patch: Partial<PhotoGradientData>, commit = false) => {
    ws.previewDocChange((d) =>
      updateLayerById(d, layerId, (l) =>
        l.gradientData ? { ...l, gradientData: { ...l.gradientData, ...patch } } : l
      )
    );
    if (commit) ws.pushCurrentSnapshot('Edit Gradient');
  };

  const handleUpdateEffects = (layerId: string, effects: PhotoLayerEffects, commit = false) => {
    ws.previewDocChange((d) => updateLayerById(d, layerId, (l) => ({ ...l, effects })));
    if (commit) ws.pushCurrentSnapshot('Update Layer Effects');
  };

  const handleToggleEffect = (layerId: string, kind: keyof PhotoLayerEffects) => {
    ws.commitDocChange('Toggle Layer Effect', (d) =>
      updateLayerById(d, layerId, (l) => {
        const base = l.effects || {};
        const defaults = createDefaultEffects();
        if (kind === 'dropShadow') {
          const cur = base.dropShadow || defaults.dropShadow!;
          return { ...l, effects: { ...base, dropShadow: { ...cur, enabled: !cur.enabled } } };
        }
        if (kind === 'outerGlow') {
          const cur = base.outerGlow || defaults.outerGlow!;
          return { ...l, effects: { ...base, outerGlow: { ...cur, enabled: !cur.enabled } } };
        }
        const cur = base.stroke || defaults.stroke!;
        return { ...l, effects: { ...base, stroke: { ...cur, enabled: !cur.enabled } } };
      })
    );
  };

  const handleCreateTextAt = (docX: number, docY: number) => {
    if (!activeDoc) return;
    const layer = createTextLayer(activeDoc.width, activeDoc.height, {
      x: docX,
      y: docY,
      color: foregroundColor,
      fontFamily: fonts[0]?.family || 'Inter',
    });
    if (layer.textData) {
      const bounds = measureTextLayerBounds(layer.textData);
      layer.transform.width = bounds.width;
      layer.transform.height = bounds.height;
      layer.transform.y = Math.round(docY - bounds.height * 0.5);
    }
    ws.commitDocChange('Add Type Layer', (d) => insertLayerAboveSelected(d, layer));
    setEditingTextLayerId(layer.id);
    setInspectorTab('properties');
  };

  const handleCreateShapeBounds = (bounds: { x: number; y: number; width: number; height: number }) => {
    const layer = createShapeLayer(activeShapeKind, bounds, {
      fillColor: foregroundColor,
      strokeColor: backgroundColor,
    });
    ws.commitDocChange(`Draw ${layer.name}`, (d) => insertLayerAboveSelected(d, layer));
    setActiveTool('move');
    setInspectorTab('properties');
  };

  const handleDragGradientAngle = (angle: number, commit: boolean) => {
    if (!activeDoc) return;
    if (selectedLayer?.kind === 'gradient' && !activeDragGradIdRef.current) {
      handleUpdateGradient(selectedLayer.id, { angle }, commit);
      return;
    }
    if (!activeDragGradIdRef.current) {
      const layer = createGradientLayer(activeDoc.width, activeDoc.height, {
        gradientKind: activeGradientKind,
        angle,
        stops: [
          { offset: 0, color: foregroundColor, opacity: 1 },
          { offset: 1, color: backgroundColor, opacity: 1 },
        ],
      });
      activeDragGradIdRef.current = layer.id;
      ws.previewDocChange((d) => insertLayerAboveSelected(d, layer));
      setInspectorTab('properties');
      if (commit) {
        activeDragGradIdRef.current = null;
        ws.pushCurrentSnapshot('Add Gradient Layer');
      }
      return;
    }
    const targetId = activeDragGradIdRef.current;
    handleUpdateGradient(targetId, { angle }, false);
    if (commit) {
      activeDragGradIdRef.current = null;
      ws.pushCurrentSnapshot('Add Gradient Layer');
    }
  };

  const handleAddPresetGradient = (stops: PhotoGradientData['stops'], angle: number) => {
    if (!activeDoc) return;
    if (selectedLayer?.kind === 'gradient') {
      handleUpdateGradient(selectedLayer.id, { stops, angle }, true);
      return;
    }
    const layer = createGradientLayer(activeDoc.width, activeDoc.height, {
      gradientKind: activeGradientKind,
      stops,
      angle,
    });
    ws.commitDocChange('Add Gradient Layer', (d) => insertLayerAboveSelected(d, layer));
    setInspectorTab('properties');
  };

  const handleApplyCrop = () => {
    if (!cropDraft || !activeDoc) return;
    ws.commitDocChange('Crop Canvas', (d) => applyCropToDocument(d, cropDraft));
    setActiveTool('move');
    window.setTimeout(fitView, 30);
  };

  const handleExport = async (format: PhotoExportFormat, quality: number) => {
    if (!activeDoc || !rendererRef.current || !window.solsticeAPI?.photoExportRgbaRaw) return;
    // Let the modal paint its loading indicator before any full-res GPU readback starts
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));

    const only = activeDoc.layers.length === 1 ? activeDoc.layers[0] : null;
    const canDirectExportAsset = Boolean(
      only &&
        window.solsticeAPI.photoExportAsset &&
        only.kind === 'image' &&
        only.assetId &&
        only.visible &&
        only.opacity >= 100 &&
        only.blendMode === 'normal' &&
        activeDoc.background === 'transparent' &&
        !only.mask?.enabled &&
        !only.effectStack?.some((e) => e.enabled) &&
        !only.effects?.dropShadow?.enabled &&
        !only.effects?.outerGlow?.enabled &&
        !only.effects?.stroke?.enabled &&
        only.transform.x === 0 &&
        only.transform.y === 0 &&
        only.transform.width === activeDoc.width &&
        only.transform.height === activeDoc.height &&
        (only.naturalWidth ?? activeDoc.width) === activeDoc.width &&
        (only.naturalHeight ?? activeDoc.height) === activeDoc.height &&
        only.transform.rotation === 0 &&
        !only.transform.flipX &&
        !only.transform.flipY
    );

    let res: PhotoSaveResult;
    if (canDirectExportAsset && only?.assetId && window.solsticeAPI.photoExportAsset) {
      await ensureAssetsPersisted(activeDoc);
      res = await window.solsticeAPI.photoExportAsset({
        assetId: only.assetId,
        format,
        quality,
        defaultName: activeDoc.title,
      });
    } else {
      const rgba = rendererRef.current.renderFullResolutionRgba(activeDoc);
      res = await window.solsticeAPI.photoExportRgbaRaw({
        rgba,
        width: activeDoc.width,
        height: activeDoc.height,
        format,
        quality,
        defaultName: activeDoc.title,
      });
    }

    if (res.success && res.fileName) {
      ws.showToast(`Exported ${res.fileName}`);
    } else if (!res.canceled && res.error) {
      ws.showToast(res.error);
    }
  };

  return (
    <div className="photo-studio-root h-screen w-screen overflow-hidden flex flex-col bg-[#141416] p-[6px] gap-[6px] relative">
      {/* Top Capsule Tab & Zoom Bar */}
      <PhotoTabBar
        tabs={ws.tabs}
        activeTabId={ws.activeTabId}
        zoom={camera.zoom}
        canUndo={Boolean(activeTab && activeTab.historyIndex > 0)}
        canRedo={Boolean(activeTab && activeTab.historyIndex < activeTab.history.length - 1)}
        showRulers={showRulers}
        onSelectTab={ws.setActiveTabId}
        onCloseTab={(id) => void ws.closeTab(id)}
        onNewCanvas={() => setShowNewModal(true)}
        onOpenImage={() => void ws.openFile()}
        onPlaceLayer={() => void ws.placeImageLayer()}
        onUndo={ws.undo}
        onRedo={ws.redo}
        onToggleRulers={() => setShowRulers((v) => !v)}
        onFitView={fitView}
        onZoom100={zoom100}
        onZoomStep={zoomStep}
        onOpenExport={() => setShowExportModal(true)}
      />

      {/* Main 3-Column Inset Rounded Matte Studio Body */}
      <div className="flex-1 min-h-0 flex gap-[6px] overflow-hidden">
        <PhotoToolRail
          activeTool={activeTool}
          activeShapeKind={activeShapeKind}
          marqueeShape={pixelTools.marqueeShape}
          blurBrushMode={retouchAndPen.blurBrushMode}
          gradientKind={
            selectedLayer?.kind === 'gradient' && selectedLayer.gradientData
              ? selectedLayer.gradientData.gradientKind
              : activeGradientKind
          }
          activeAiTool={activeAiTool}
          foregroundColor={foregroundColor}
          backgroundColor={backgroundColor}
          onSelectTool={setActiveTool}
          onSelectShapeKind={setActiveShapeKind}
          onChangeMarqueeShape={pixelTools.setMarqueeShape}
          onChangeBlurBrushMode={retouchAndPen.setBlurBrushMode}
          onChangeGradientKind={(kind) => {
            setActiveGradientKind(kind);
            if (selectedLayer?.kind === 'gradient') {
              handleUpdateGradient(selectedLayer.id, { gradientKind: kind }, true);
            }
          }}
          onSelectAiTool={setActiveAiTool}
          onSwapColors={() => {
            setForegroundColor(backgroundColor);
            setBackgroundColor(foregroundColor);
          }}
          onResetColors={() => {
            setForegroundColor('#ffffff');
            setBackgroundColor('#000000');
          }}
          onFocusColorPanel={() => setInspectorTab('color')}
        />

        {/* Center Column: Rounded Options Strip + Rounded Inset GPU Canvas Stage */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-[6px] overflow-hidden">
          <PhotoOptionsBar
            activeTool={activeTool}
            activeShapeKind={activeShapeKind}
            activeGradientKind={activeGradientKind}
            selectedLayer={selectedLayer}
            fonts={fonts}
            autoSelect={autoSelect}
            showTransformControls={showTransformControls}
            showRulers={showRulers}
            sampledHex={sampledHex}
            sampledRgb={sampledRgb}
            cropDraft={cropDraft}
            onToggleAutoSelect={setAutoSelect}
            onToggleTransformControls={setShowTransformControls}
            onToggleRulers={setShowRulers}
            onAlignLayer={(axis) =>
              selectedLayer &&
              ws.commitDocChange('Align Layer', (d) => alignLayerToCanvas(d, selectedLayer.id, axis))
            }
            onFlipLayer={(axis) =>
              selectedLayer &&
              ws.commitDocChange(axis === 'x' ? 'Flip Horizontal' : 'Flip Vertical', (d) =>
                updateLayerTransform(d, selectedLayer.id, {
                  flipX: axis === 'x' ? !selectedLayer.transform.flipX : selectedLayer.transform.flipX,
                  flipY: axis === 'y' ? !selectedLayer.transform.flipY : selectedLayer.transform.flipY,
                })
              )
            }
            onRotate90={() =>
              selectedLayer &&
              ws.commitDocChange('Rotate 90°', (d) =>
                updateLayerTransform(d, selectedLayer.id, {
                  rotation: (selectedLayer.transform.rotation + 90) % 360,
                })
              )
            }
            onUpdateCropDraft={(patch) => setCropDraft((cur) => (cur ? { ...cur, ...patch } : cur))}
            onApplyCrop={handleApplyCrop}
            onCancelCrop={() => setActiveTool('move')}
            onResetCrop={() =>
              activeDoc &&
              setCropDraft({
                x: 0,
                y: 0,
                width: activeDoc.width,
                height: activeDoc.height,
                straightenDeg: 0,
                aspect: 'free',
                showThirds: true,
              })
            }
            onFitView={fitView}
            onZoom100={zoom100}
            onUpdateTextStyle={(patch, commit) =>
              selectedLayer && handleUpdateText(selectedLayer.id, patch, commit)
            }
            onUpdateGradient={(patch, commit) =>
              selectedLayer && handleUpdateGradient(selectedLayer.id, patch, commit)
            }
            onAddPresetGradient={handleAddPresetGradient}
            hasSelection={Boolean(pixelTools.selection)}
            marqueeShape={pixelTools.marqueeShape}
            selectionMode={pixelTools.selectionMode}
            selectionFeather={pixelTools.selectionFeather}
            wandTolerance={pixelTools.wandTolerance}
            wandContiguous={pixelTools.wandContiguous}
            onChangeSelectionMode={pixelTools.setSelectionMode}
            onChangeSelectionFeather={pixelTools.setSelectionFeather}
            onChangeWandTolerance={pixelTools.setWandTolerance}
            onToggleWandContiguous={pixelTools.setWandContiguous}
            onInvertSelection={pixelTools.invertSelection}
            onMaskFromSelection={pixelTools.maskFromSelection}
            onDuplicateSelection={() => void pixelTools.duplicateSelectionToLayer()}
            onDeselect={pixelTools.deselect}
            brushSize={pixelTools.brushSize}
            brushHardness={pixelTools.brushHardness}
            brushOpacity={pixelTools.brushOpacity}
            brushColor={foregroundColor}
            paintMaskMode={pixelTools.paintMaskMode}
            onChangeBrushSize={pixelTools.setBrushSize}
            onChangeBrushHardness={pixelTools.setBrushHardness}
            onChangeBrushOpacity={pixelTools.setBrushOpacity}
            onChangeBrushColor={setForegroundColor}
            onTogglePaintMaskMode={(v) => {
              pixelTools.setPaintMaskMode(v);
              if (v) {
                setForegroundColor('#000000');
                setBackgroundColor('#ffffff');
              }
            }}
            retouchSize={retouchAndPen.retouchSize}
            retouchStrength={retouchAndPen.retouchStrength}
            blurBrushMode={retouchAndPen.blurBrushMode}
            hasCloneSource={Boolean(retouchAndPen.cloneSource)}
            onChangeRetouchSize={retouchAndPen.setRetouchSize}
            onChangeRetouchStrength={retouchAndPen.setRetouchStrength}
            penPointCount={retouchAndPen.penPoints.length}
            penFillEnabled={retouchAndPen.penFillEnabled}
            penStrokeWidth={retouchAndPen.penStrokeWidth}
            onTogglePenFill={retouchAndPen.setPenFillEnabled}
            onChangePenStrokeWidth={retouchAndPen.setPenStrokeWidth}
            onPenCommitShape={retouchAndPen.penCommitShape}
            onPenMakeSelection={retouchAndPen.penMakeSelection}
            onPenMakeMask={retouchAndPen.penMakeMask}
            onPenClear={retouchAndPen.penClear}
            aiBarProps={{
              doc: activeDoc,
              activeAiTool,
              capabilities: aiTools.capabilities,
              downloadingModelId: aiTools.downloadingModelId,
              downloadProgress: aiTools.downloadProgress,
              busyTask: aiTools.busyTask,
              errorMessage: aiTools.errorMessage,
              onClearError: aiTools.clearError,
              onDownloadModel: (id) => void aiTools.downloadModel(id),
              onCancelDownload: (id) => void aiTools.cancelDownload(id),
              onCancelJob: () => void aiTools.cancelJob(),
              onDeleteModel: (id) => void aiTools.deleteModel(id),
              onRunUpscale: (opts) => void aiTools.runUpscale(opts),
              onRunRemoveBg: (opts) => void aiTools.runRemoveBackground(opts),
            }}
          />

          <div className="flex-1 min-h-0 flex rounded-[14px] overflow-hidden bg-[#1b1b1e]">
            {activeDoc ? (
              <PhotoViewport
                doc={activeDoc}
                camera={camera}
                activeTool={activeTool}
                activeShapeKind={activeShapeKind}
                editingTextLayerId={editingTextLayerId}
                fontTick={fontTick}
                spacePanning={spacePanning}
                showRulers={showRulers}
                autoSelect={autoSelect}
                showTransformControls={showTransformControls}
                cropDraft={cropDraft}
                rendererRef={rendererRef}
                onCameraChange={setActiveCamera}
                onViewportSize={(w, h) => {
                  viewportSizeRef.current = { w, h };
                }}
                onSelectLayer={handleSelectLayer}
                onPreviewTransform={(id, patch) =>
                  ws.previewDocChange((d) => updateLayerTransform(d, id, patch))
                }
                onScaleTextFontSize={handleScaleTextFontSize}
                onCommitTransform={(label) => ws.pushCurrentSnapshot(label)}
                onSampleColor={(hex, rgb) => {
                  setSampledHex(hex);
                  setSampledRgb(rgb);
                  setForegroundColor(hex);
                }}
                onAssetsLoaded={() => setThumbTick((t) => t + 1)}
                onHistogramUpdate={setHistogram}
                onChangeCrop={(patch) => setCropDraft((cur) => (cur ? { ...cur, ...patch } : cur))}
                onApplyCrop={handleApplyCrop}
                onCancelCrop={() => setActiveTool('move')}
                onCreateTextAt={handleCreateTextAt}
                onStartEditText={(l) => setEditingTextLayerId(l.id)}
                onChangeTextValue={(id, text) => handleUpdateText(id, { text }, false)}
                onFinishEditText={() => {
                  if (!editingTextLayerId) return;
                  setEditingTextLayerId(null);
                  ws.pushCurrentSnapshot('Edit Text');
                }}
                onCreateShapeBounds={handleCreateShapeBounds}
                onDragGradientAngle={handleDragGradientAngle}
                selection={pixelTools.selection}
                marqueeShape={pixelTools.marqueeShape}
                brushSize={pixelTools.brushSize}
                onApplyMarquee={pixelTools.applyMarqueeSelection}
                onApplyLasso={pixelTools.applyLassoSelection}
                onApplyMagicWand={pixelTools.applyMagicWandAt}
                onStartBrush={(dx, dy, m) => void pixelTools.startBrushStroke(dx, dy, m)}
                onMoveBrush={pixelTools.moveBrushStroke}
                onEndBrush={pixelTools.endBrushStroke}
                retouchSize={retouchAndPen.retouchSize}
                cloneSource={retouchAndPen.cloneSource}
                liveCloneSample={retouchAndPen.liveCloneSample}
                onSetCloneSource={retouchAndPen.setCloneSourceAt}
                onStartRetouch={(dx, dy, t) => void retouchAndPen.startRetouchStroke(dx, dy, t)}
                onMoveRetouch={retouchAndPen.moveRetouchStroke}
                onEndRetouch={retouchAndPen.endRetouchStroke}
                penPoints={retouchAndPen.penPoints}
                penClosed={retouchAndPen.penClosed}
                onPenPointerDown={retouchAndPen.penPointerDown}
                onPenPointerMove={retouchAndPen.penPointerMove}
                onPenPointerUp={retouchAndPen.penPointerUp}
              />
            ) : (
              <PhotoStartView
                recentProjects={ws.recentProjects}
                onOpenImage={() => void ws.openFile()}
                onNewCanvas={() => setShowNewModal(true)}
                onOpenRecent={(path) => void ws.openFile(path)}
                onDeleteRecent={async (path) => {
                  await window.solsticeAPI?.deleteFile?.(path);
                  void ws.refreshRecents();
                }}
              />
            )}
          </div>
        </div>

        <PhotoInspector
          doc={activeDoc}
          fonts={fonts}
          activeTab={inspectorTab}
          onSelectTab={setInspectorTab}
          history={activeTab?.history || []}
          historyIndex={activeTab?.historyIndex ?? 0}
          onJumpHistory={ws.jumpToHistory}
          histogram={histogram}
          foregroundColor={foregroundColor}
          backgroundColor={backgroundColor}
          onChangeForeground={(hex, commit = false) => {
            setForegroundColor(hex);
            if (!selectedLayer) return;
            if (selectedLayer.kind === 'text') {
              handleUpdateText(selectedLayer.id, { color: hex }, commit);
            } else if (selectedLayer.kind === 'shape' && selectedLayer.shapeData) {
              const patch =
                selectedLayer.shapeData.shapeKind === 'line'
                  ? { strokeColor: hex }
                  : { fillColor: hex, fillEnabled: true };
              handleUpdateShape(selectedLayer.id, patch, commit);
            } else if (selectedLayer.kind === 'solid') {
              ws.previewDocChange((d) =>
                updateLayerById(d, selectedLayer.id, (l) => ({ ...l, fillColor: hex }))
              );
              if (commit) ws.pushCurrentSnapshot('Change Fill Color');
            }
          }}
          onChangeBackground={setBackgroundColor}
          getThumbnail={(assetId, layerId) => rendererRef.current?.tiles.getThumbnail(assetId, layerId)}
          onSelectLayer={handleSelectLayer}
          onToggleVisible={(id) =>
            ws.commitDocChange('Toggle Visibility', (d) =>
              updateLayerById(d, id, (l) => ({ ...l, visible: !l.visible }))
            )
          }
          onToggleLock={(id) =>
            ws.commitDocChange('Toggle Lock', (d) =>
              updateLayerById(d, id, (l) => ({ ...l, locked: !l.locked }))
            )
          }
          onToggleGroupExpand={(id) =>
            ws.previewDocChange((d) =>
              updateLayerById(d, id, (l) => ({ ...l, expanded: l.expanded === false }))
            )
          }
          onRenameLayer={(id, name) =>
            ws.commitDocChange(`Rename Layer`, (d) => updateLayerById(d, id, (l) => ({ ...l, name })))
          }
          onChangeBlendMode={(id, blendMode) =>
            ws.commitDocChange(`Blend Mode: ${blendMode}`, (d) =>
              updateLayerById(d, id, (l) => ({ ...l, blendMode }))
            )
          }
          onPreviewOpacity={(id, opacity) =>
            ws.previewDocChange((d) => updateLayerById(d, id, (l) => ({ ...l, opacity })))
          }
          onCommitOpacity={() => ws.pushCurrentSnapshot('Change Layer Opacity')}
          onReorderLayer={(srcId, targetIdx) =>
            ws.commitDocChange('Reorder Layers', (d) => reorderLayer(d, srcId, targetIdx))
          }
          onAddEmptyAdjustmentLayer={() => {
            ws.commitDocChange('New Adjustment Layer', (d) =>
              insertLayerAboveSelected(d, createAdjustmentLayer())
            );
            setInspectorTab('effects');
          }}
          onAddEffect={(layerId, kind: PhotoAdjustmentKind) =>
            ws.commitDocChange(`Add ${EFFECT_LABELS[kind]}`, (d) =>
              addEffectToLayer(d, layerId, kind)
            )
          }
          onToggleEffectInStack={(layerId, kind) =>
            ws.commitDocChange(`Toggle ${EFFECT_LABELS[kind]}`, (d) =>
              toggleEffectInStack(d, layerId, kind)
            )
          }
          onResetEffectInStack={(layerId, kind) =>
            ws.commitDocChange(`Reset ${EFFECT_LABELS[kind]}`, (d) =>
              resetEffectInStack(d, layerId, kind)
            )
          }
          onRemoveEffectInStack={(layerId, kind) =>
            ws.commitDocChange(`Remove ${EFFECT_LABELS[kind]}`, (d) =>
              removeEffectFromLayer(d, layerId, kind)
            )
          }
          onAddStyleEffect={(layerId, styleKey) =>
            ws.commitDocChange(`Add ${EFFECT_LABELS[styleKey]}`, (d) =>
              addStyleEffectToLayer(d, layerId, styleKey)
            )
          }
          onRemoveStyleEffect={(layerId, styleKey) =>
            ws.commitDocChange(`Remove ${EFFECT_LABELS[styleKey]}`, (d) =>
              removeStyleEffectFromLayer(d, layerId, styleKey)
            )
          }
          onApplyPreset={(layerId, presetId) =>
            ws.commitDocChange('Apply Effect Preset', (d) =>
              applyPresetToLayer(d, layerId, presetId)
            )
          }
          onAddSolidLayer={() =>
            activeDoc &&
            ws.commitDocChange('New Color Fill', (d) =>
              insertLayerAboveSelected(d, createSolidLayer(d.width, d.height, foregroundColor))
            )
          }
          onAddGroup={() =>
            ws.commitDocChange('New Group', (d) => insertLayerAboveSelected(d, createGroupLayer()))
          }
          onPlaceImage={() => void ws.placeImageLayer()}
          onToggleMask={(id) =>
            ws.commitDocChange('Toggle Layer Mask', (d) =>
              updateLayerById(d, id, (l) => ({ ...l, mask: l.mask ? null : createDefaultMask('rect') }))
            )
          }
          onToggleEffect={handleToggleEffect}
          onDuplicateLayer={(id) =>
            ws.commitDocChange('Duplicate Layer', (d) => duplicateLayerById(d, id))
          }
          onDeleteLayer={(id) => ws.commitDocChange('Delete Layer', (d) => deleteLayerById(d, id))}
          onPreviewTransform={(id, patch) =>
            ws.previewDocChange((d) => updateLayerTransform(d, id, patch))
          }
          onCommitTransform={(label) => ws.pushCurrentSnapshot(label)}
          onFlipLayer={(axis) =>
            selectedLayer &&
            ws.commitDocChange(axis === 'x' ? 'Flip Horizontal' : 'Flip Vertical', (d) =>
              updateLayerTransform(d, selectedLayer.id, {
                flipX: axis === 'x' ? !selectedLayer.transform.flipX : selectedLayer.transform.flipX,
                flipY: axis === 'y' ? !selectedLayer.transform.flipY : selectedLayer.transform.flipY,
              })
            )
          }
          onFitLayerToCanvas={() => {
            if (!activeDoc || !selectedLayer) return;
            const scale = Math.min(
              activeDoc.width / Math.max(1, selectedLayer.transform.width),
              activeDoc.height / Math.max(1, selectedLayer.transform.height)
            );
            const nw = Math.round(selectedLayer.transform.width * scale);
            const nh = Math.round(selectedLayer.transform.height * scale);
            ws.commitDocChange('Fit Layer to Canvas', (d) =>
              updateLayerTransform(d, selectedLayer.id, {
                width: nw,
                height: nh,
                x: Math.round((activeDoc.width - nw) * 0.5),
                y: Math.round((activeDoc.height - nh) * 0.5),
                rotation: 0,
              })
            );
          }}
          onResetLayerTransform={() => {
            if (!activeDoc || !selectedLayer) return;
            const nw = selectedLayer.naturalWidth || activeDoc.width;
            const nh = selectedLayer.naturalHeight || activeDoc.height;
            ws.commitDocChange('Reset Transform', (d) =>
              updateLayerTransform(d, selectedLayer.id, {
                width: nw,
                height: nh,
                x: Math.round((activeDoc.width - nw) * 0.5),
                y: Math.round((activeDoc.height - nh) * 0.5),
                rotation: 0,
                flipX: false,
                flipY: false,
              })
            );
          }}
          onUpdateMask={(id, mask, commit) => {
            ws.previewDocChange((d) => updateLayerById(d, id, (l) => ({ ...l, mask })));
            if (commit) ws.pushCurrentSnapshot('Update Layer Mask');
          }}
          onChangeDocBackground={(bg) =>
            ws.commitDocChange('Change Canvas Backdrop', (d) => ({ ...d, background: bg }))
          }
          onUpdateText={handleUpdateText}
          onUpdateShape={handleUpdateShape}
          onUpdateGradient={handleUpdateGradient}
          onUpdateEffects={handleUpdateEffects}
          onStartEditText={(id) => setEditingTextLayerId(id)}
          onStartPaintMask={() => {
            setActiveTool('brush');
            pixelTools.setPaintMaskMode(true);
            setForegroundColor('#000000');
            setBackgroundColor('#ffffff');
          }}
          onPreviewAdjustment={(patch) =>
            ws.previewDocChange((d) => patchActiveAdjustment(d, patch))
          }
          onCommitAdjustment={(label) => ws.pushCurrentSnapshot(label)}
        />
      </div>

      {/* Modals */}
      {showNewModal && (
        <PhotoNewCanvasModal
          onClose={() => setShowNewModal(false)}
          onCreate={(opts) => void ws.createNewCanvas(opts)}
        />
      )}

      {showExportModal && activeDoc && (
        <PhotoExportModal
          doc={activeDoc}
          onClose={() => setShowExportModal(false)}
          onExport={handleExport}
        />
      )}

      {/* Topaz-style Before / After AI Comparison Overlay */}
      <AnimatePresence>
        {aiTools.pendingPreview && (
          <PhotoAiCompareModal
            preview={aiTools.pendingPreview}
            applying={aiTools.applyingPreview}
            onApply={() => void aiTools.applyPendingPreview()}
            onDiscard={() => void aiTools.discardPendingPreview()}
          />
        )}
      </AnimatePresence>

      {/* Drag-and-Drop Overlay */}
      <AnimatePresence>
        {isDraggingFile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-50 bg-[#1b1b1e]/80 backdrop-blur-[2px] flex items-center justify-center"
          >
            <div className="px-6 py-4 rounded-[10px] bg-[#252529] border border-[#8f74c9] text-[13px] font-medium text-white shadow-2xl">
              Drop image or .solphoto project to open
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading & Toast Feedback */}
      <AnimatePresence>
        {ws.loadingMessage && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-[7px] bg-[#232326]/95 text-[11.5px] text-[#ececef] flex items-center gap-2 shadow-xl"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#a288db]" />
            <span>{ws.loadingMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {ws.toast && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-[7px] bg-[#232326]/95 border border-white/12 text-[11.5px] text-[#ececef] shadow-xl"
          >
            {ws.toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
