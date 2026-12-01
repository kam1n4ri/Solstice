import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { PhotoCropRect, PhotoOpenPayload, PhotoShapeLayer, PhotoToolId } from './engine/photoTypes';
import { clampCropRect } from './engine/photoHitTest';
import { generateThumbnailDataUrl } from './engine/photoRenderer';
import { usePhotoHistory } from './usePhotoHistory';
import { usePhotoViewActions } from './usePhotoViewActions';
import { PhotoCenterBar } from './PhotoCenterBar';
import { PhotoLeftStudioPanel } from './PhotoLeftStudioPanel';
import { PhotoBottomDock } from './PhotoBottomDock';
import { PhotoCanvasStage } from './PhotoCanvasStage';
import { PhotoRightInspector } from './PhotoRightInspector';
import { PhotoContextMenu } from './PhotoContextMenu';

interface PhotoViewProps {
  initialData: PhotoOpenPayload;
  onBackToHome: () => void;
}

export const PhotoView: React.FC<PhotoViewProps> = ({ initialData, onBackToHome }) => {
  const {
    project,
    selectedLayerId,
    setSelectedLayerId,
    filePath,
    statusText,
    isDirty,
    canUndo,
    canRedo,
    commitProject,
    undo,
    redo,
    flushAutoSave,
    handleExport,
  } = usePhotoHistory({ initialData });

  const [activeTool, setActiveTool] = useState<PhotoToolId>('select');
  const [zoom, setZoom] = useState(() => {
    const maxW = Math.max(320, window.innerWidth - 580);
    const maxH = Math.max(280, window.innerHeight - 140);
    return Math.min(1, Math.max(0.15, Math.min(maxW / initialData.project.width, maxH / initialData.project.height) * 0.9));
  });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isSpaceDown, setIsSpaceDown] = useState(false);
  const [brushSize, setBrushSize] = useState(14);
  const [brushOpacity, setBrushOpacity] = useState(0.95);
  const [brushColor, setBrushColor] = useState('#c084fc');
  const [cropAspect, setCropAspect] = useState('free');
  const [cropRect, setCropRect] = useState<PhotoCropRect>({
    x: 0,
    y: 0,
    width: initialData.project.width,
    height: initialData.project.height,
  });
  const [installedFonts, setInstalledFonts] = useState<string[]>([]);
  const [contextMenu, setContextMenu] = useState<{ layerId: string; x: number; y: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    window.solsticeAPI?.getInstalledFonts?.().then((fonts) => {
      setInstalledFonts((fonts || []).map((f) => f.name));
    }).catch(() => {});
    return window.solsticeAPI?.onFontsUpdated?.((fonts) => {
      setInstalledFonts((fonts || []).map((f) => f.name));
    });
  }, []);

  const fitScreen = useCallback(() => {
    const maxW = Math.max(320, window.innerWidth - 580);
    const maxH = Math.max(280, window.innerHeight - 140);
    const nextZoom = Math.min(1, Math.max(0.15, Math.min(maxW / project.width, maxH / project.height) * 0.9));
    setZoom(nextZoom);
    setPan({ x: 0, y: 0 });
  }, [project.width, project.height]);

  const resetCropRect = useCallback(() => {
    setCropRect({ x: 0, y: 0, width: project.width, height: project.height });
  }, [project.width, project.height]);

  const selectedLayer = project.layers.find((l) => l.id === selectedLayerId) || null;
  const previewDataUrl = useMemo(() => {
    try {
      return generateThumbnailDataUrl(project);
    } catch {
      return project.thumbnailDataUrl || '';
    }
  }, [project]);

  const {
    addImageLayer,
    addPaintLayer,
    addTextLayer,
    addShapeLayer,
    updateLayer,
    handleQuickAction,
    moveLayer,
    duplicateLayer,
    deleteLayer,
  } = usePhotoViewActions({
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
  });

  const ctxLayer = contextMenu
    ? project.layers.find((l) => l.id === contextMenu.layerId) || null
    : null;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-surface-container-low text-on-surface select-none font-sans p-2.5 gap-2.5">
      <PhotoLeftStudioPanel
        title={project.title}
        onTitleChange={(title) => commitProject((prev) => ({ ...prev, title }), false)}
        statusText={statusText}
        filePath={filePath}
        onBackToHome={async () => {
          if (isDirty) await flushAutoSave(true);
          onBackToHome();
        }}
        layers={project.layers}
        selectedLayerId={selectedLayerId}
        onSelectLayer={setSelectedLayerId}
        onUpdateLayer={updateLayer}
        onMoveLayer={moveLayer}
        onDuplicateLayer={duplicateLayer}
        onDeleteLayer={deleteLayer}
        onAddImage={addImageLayer}
        onAddPaint={addPaintLayer}
        onAddText={addTextLayer}
        onAddShape={(kind: PhotoShapeLayer['shapeKind']) => addShapeLayer(kind)}
      />

      <div className="flex-1 min-w-0 flex flex-col gap-2 relative">
        <PhotoCenterBar
          canvasSizeLabel={`${project.width} × ${project.height}`}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onExport={handleExport}
        />

        <div className="flex-1 min-h-0 relative flex">
          <PhotoCanvasStage
            project={project}
            selectedLayerId={selectedLayerId}
            activeTool={activeTool}
            zoom={zoom}
            pan={pan}
            setZoom={setZoom}
            setPan={setPan}
            isSpaceDown={isSpaceDown}
            brushSize={brushSize}
            brushOpacity={brushOpacity}
            brushColor={brushColor}
            cropRect={cropRect}
            cropAspect={cropAspect}
            setCropRect={setCropRect}
            onSelectLayer={setSelectedLayerId}
            onCommitProject={commitProject}
            onSampleColor={(hex) => {
              setBrushColor(hex);
              setActiveTool('brush');
            }}
            onOpenContextMenu={(layerId, x, y) => setContextMenu({ layerId, x, y })}
            canvasRef={canvasRef}
            overlayCanvasRef={overlayCanvasRef}
          />

          <PhotoBottomDock
            activeTool={activeTool}
            onSelectTool={(t) => {
              if (t === 'crop') resetCropRect();
              setActiveTool(t);
            }}
            zoom={zoom}
            onZoomChange={setZoom}
            onFitScreen={fitScreen}
            brushSize={brushSize}
            brushOpacity={brushOpacity}
            brushColor={brushColor}
            onBrushSizeChange={setBrushSize}
            onBrushOpacityChange={setBrushOpacity}
            onBrushColorChange={setBrushColor}
            cropAspect={cropAspect}
            onCropAspectChange={(ratio) => {
              setCropAspect(ratio);
              if (ratio !== 'free') {
                const [aw, ah] = ratio.split(':').map(Number);
                if (aw > 0 && ah > 0) {
                  setCropRect((r) => clampCropRect({ ...r, height: Math.round((r.width * ah) / aw) }, project.width, project.height));
                }
              }
            }}
            onApplyCrop={() => {
              const r = clampCropRect(cropRect, project.width, project.height);
              commitProject((prev) => ({
                ...prev,
                width: r.width,
                height: r.height,
                layers: prev.layers.map((l) => ({ ...l, x: l.x - r.x, y: l.y - r.y })),
              }));
              setActiveTool('select');
            }}
            onCancelCrop={() => setActiveTool('select')}
            onInsertText={addTextLayer}
            onInsertShape={(kind) => addShapeLayer(kind)}
          />
        </div>
      </div>

      <PhotoRightInspector
        project={project}
        selectedLayerId={selectedLayerId}
        installedFonts={installedFonts}
        previewDataUrl={previewDataUrl}
        onFitScreen={fitScreen}
        onUpdateLayer={updateLayer}
        onQuickAction={handleQuickAction}
        onUpdateAdjustments={(adj, record = true) => {
          if (!selectedLayer) return;
          updateLayer(selectedLayer.id, (l) => ({ ...l, adjustments: adj }), record);
        }}
        onUpdateCanvas={(w, h, bg, cornerRadius) => {
          commitProject((prev) => ({
            ...prev,
            width: w,
            height: h,
            background: bg,
            ...(cornerRadius !== undefined ? { cornerRadius } : {}),
          }));
        }}
      />

      {contextMenu && ctxLayer && (
        <PhotoContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          layer={ctxLayer}
          canDelete={project.layers.length > 1}
          onClose={() => setContextMenu(null)}
          onMove={(dir) => moveLayer(ctxLayer.id, dir)}
          onDuplicate={() => duplicateLayer(ctxLayer.id)}
          onFlip={(axis) => updateLayer(ctxLayer.id, (l) => (axis === 'x' ? { ...l, flipX: !l.flipX } : { ...l, flipY: !l.flipY }))}
          onToggleLock={() => updateLayer(ctxLayer.id, (l) => ({ ...l, locked: !l.locked }))}
          onDelete={() => deleteLayer(ctxLayer.id)}
        />
      )}
    </div>
  );
};
