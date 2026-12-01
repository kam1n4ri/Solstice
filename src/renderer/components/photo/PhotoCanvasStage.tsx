import React, { useEffect, useState } from 'react';
import { PhotoCropRect, PhotoProject, PhotoToolId } from './engine/photoTypes';
import { renderProjectToCanvas } from './engine/photoRenderer';
import { getLayerHandles, hitTestLayers } from './engine/photoHitTest';
import { usePhotoStagePointer } from './usePhotoStagePointer';

interface PhotoCanvasStageProps {
  project: PhotoProject;
  selectedLayerId: string | null;
  activeTool: PhotoToolId;
  zoom: number;
  pan: { x: number; y: number };
  setZoom: (zoom: number) => void;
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
  onOpenContextMenu: (layerId: string, clientX: number, clientY: number) => void;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  overlayCanvasRef: React.RefObject<HTMLCanvasElement>;
}

export const PhotoCanvasStage: React.FC<PhotoCanvasStageProps> = ({
  project,
  selectedLayerId,
  activeTool,
  zoom,
  pan,
  setZoom,
  setPan,
  isSpaceDown,
  brushSize,
  brushOpacity,
  brushColor,
  cropRect,
  cropAspect,
  setCropRect,
  onSelectLayer,
  onCommitProject,
  onSampleColor,
  onOpenContextMenu,
  canvasRef,
  overlayCanvasRef,
}) => {
  const [renderTick, setRenderTick] = useState(0);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  const { snapGuides, handlePointerDown, handlePointerMove, handlePointerUp } =
    usePhotoStagePointer({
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
      cropRect,
      cropAspect,
      setCropRect,
      onSelectLayer,
      onCommitProject,
      onSampleColor,
      canvasRef,
      overlayCanvasRef,
    });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderProjectToCanvas(ctx, project, {
      showCheckerboard: true,
      onAsyncAssetReady: () => setRenderTick((t) => t + 1),
    });
  }, [project, renderTick, canvasRef]);

  const selectedLayer = project.layers.find((l) => l.id === selectedLayerId) || null;
  const handles = selectedLayer && activeTool === 'select' ? getLayerHandles(selectedLayer, zoom) : null;
  const editingTextLayer = project.layers.find(
    (l) => l.id === editingTextId && l.kind === 'text'
  );

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      setZoom(Math.max(0.15, Math.min(4, zoom * factor)));
    } else {
      setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * project.width;
    const py = ((e.clientY - rect.top) / rect.height) * project.height;
    const hit = hitTestLayers(project.layers, px, py);
    const targetId = hit?.id || selectedLayerId;
    if (targetId) {
      onSelectLayer(targetId);
      onOpenContextMenu(targetId, e.clientX, e.clientY);
    }
  };

  const cursorClass = isSpaceDown
    ? 'cursor-grab active:cursor-grabbing'
    : activeTool === 'eyedropper' || activeTool === 'brush' || activeTool === 'eraser'
    ? 'cursor-crosshair'
    : 'cursor-default';

  return (
    <div
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onContextMenu={handleContextMenu}
      onDoubleClick={() => {
        if (selectedLayer?.kind === 'text') setEditingTextId(selectedLayer.id);
      }}
      className={`flex-1 relative overflow-hidden flex items-center justify-center rounded-2xl bg-surface-container-low/60 dark:bg-[#090a0e] border border-outline-variant/20 dark:border-white/[0.06] select-none ${cursorClass}`}
    >
      <div
        style={{
          width: project.width,
          height: project.height,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className="relative shadow-[0_18px_50px_rgba(15,23,42,0.16)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)] ring-1 ring-black/10 dark:ring-white/10 shrink-0"
      >
        <canvas
          ref={canvasRef}
          width={project.width}
          height={project.height}
          className="block w-full h-full"
        />

        <canvas
          ref={overlayCanvasRef}
          width={project.width}
          height={project.height}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        <svg
          viewBox={`0 0 ${project.width} ${project.height}`}
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        >
          {snapGuides.map((g, i) => (
            <line
              key={`g_${i}`}
              x1={g.axis === 'x' ? g.position : 0}
              y1={g.axis === 'x' ? 0 : g.position}
              x2={g.axis === 'x' ? g.position : project.width}
              y2={g.axis === 'x' ? project.height : g.position}
              stroke="#d946ef"
              strokeWidth={1.5 / zoom}
              strokeDasharray={`${4 / zoom} ${4 / zoom}`}
            />
          ))}

          {handles && selectedLayer && selectedLayer.visible && (
            <g>
              <polygon
                points={`${handles.nw.x},${handles.nw.y} ${handles.ne.x},${handles.ne.y} ${handles.se.x},${handles.se.y} ${handles.sw.x},${handles.sw.y}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth={1.5 / zoom}
              />
              <line
                x1={(handles.nw.x + handles.ne.x) / 2}
                y1={(handles.nw.y + handles.ne.y) / 2}
                x2={handles.rot.x}
                y2={handles.rot.y}
                stroke="#ffffff"
                strokeWidth={1.25 / zoom}
              />
              {(['nw', 'ne', 'se', 'sw', 'rot'] as const).map((id) => (
                <circle
                  key={id}
                  cx={handles[id].x}
                  cy={handles[id].y}
                  r={5.5 / zoom}
                  fill="#ffffff"
                  stroke="#581c87"
                  strokeWidth={1.5 / zoom}
                />
              ))}
            </g>
          )}

          {activeTool === 'crop' && (
            <g>
              <path
                d={`M0,0 H${project.width} V${project.height} H0 Z M${cropRect.x},${cropRect.y} V${
                  cropRect.y + cropRect.height
                } H${cropRect.x + cropRect.width} V${cropRect.y} Z`}
                fill="rgba(15, 23, 42, 0.52)"
                fillRule="evenodd"
              />
              <rect
                x={cropRect.x}
                y={cropRect.y}
                width={cropRect.width}
                height={cropRect.height}
                fill="none"
                stroke="#ffffff"
                strokeWidth={1.75 / zoom}
              />
              {[1 / 3, 2 / 3].map((f) => (
                <React.Fragment key={f}>
                  <line
                    x1={cropRect.x + cropRect.width * f}
                    y1={cropRect.y}
                    x2={cropRect.x + cropRect.width * f}
                    y2={cropRect.y + cropRect.height}
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={1 / zoom}
                  />
                  <line
                    x1={cropRect.x}
                    y1={cropRect.y + cropRect.height * f}
                    x2={cropRect.x + cropRect.width}
                    y2={cropRect.y + cropRect.height * f}
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth={1 / zoom}
                  />
                </React.Fragment>
              ))}
            </g>
          )}
        </svg>

        {editingTextLayer && editingTextLayer.kind === 'text' && (
          <textarea
            autoFocus
            value={editingTextLayer.text}
            onChange={(e) => {
              const val = e.target.value;
              onCommitProject(
                (prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.id === editingTextLayer.id && l.kind === 'text'
                      ? { ...l, text: val, name: val.slice(0, 22) || 'Text' }
                      : l
                  ),
                }),
                false
              );
            }}
            onBlur={() => {
              onCommitProject((prev) => ({ ...prev }), true);
              setEditingTextId(null);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: editingTextLayer.x,
              top: editingTextLayer.y,
              width: editingTextLayer.width,
              height: editingTextLayer.height,
              fontFamily: editingTextLayer.fontFamily,
              fontSize: editingTextLayer.fontSize,
              fontWeight: editingTextLayer.fontWeight,
              color: editingTextLayer.color,
              textAlign: editingTextLayer.textAlign,
            }}
            className="absolute z-30 bg-surface-container-lowest/90 border border-fuchsia-400/70 rounded-lg p-1.5 resize-none focus:outline-none"
          />
        )}
      </div>
    </div>
  );
};
