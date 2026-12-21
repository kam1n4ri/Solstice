import React, { useRef, useState } from 'react';
import { PhotoLayer, PhotoLayerTransform } from '@shared/types/photo';
import { PhotoCamera } from './engine/photoMatrixUtils';
import { isTransformableLayer } from './state/photoLayerOps';

interface PhotoTransformOverlayProps {
  layer: PhotoLayer;
  docWidth: number;
  docHeight: number;
  camera: PhotoCamera;
  onPreviewTransform: (patch: Partial<PhotoLayerTransform>) => void;
  onScaleTextFontSize?: (fontSize: number, x: number, y: number) => void;
  onTrySelectHigherLayer?: (docX: number, docY: number) => boolean;
  onCommitTransform: (label: string) => void;
  onDoubleClickLayer?: (layer: PhotoLayer) => void;
}

type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate';

const HANDLES: Array<{ id: HandleId; left: string; top: string; cursor: string }> = [
  { id: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
  { id: 'n', left: '50%', top: '0%', cursor: 'ns-resize' },
  { id: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
  { id: 'e', left: '100%', top: '50%', cursor: 'ew-resize' },
  { id: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
  { id: 's', left: '50%', top: '100%', cursor: 'ns-resize' },
  { id: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
  { id: 'w', left: '0%', top: '50%', cursor: 'ew-resize' },
];

export const PhotoTransformOverlay: React.FC<PhotoTransformOverlayProps> = ({
  layer,
  docWidth,
  docHeight,
  camera,
  onPreviewTransform,
  onScaleTextFontSize,
  onTrySelectHigherLayer,
  onCommitTransform,
  onDoubleClickLayer,
}) => {
  const [badgeText, setBadgeText] = useState<string | null>(null);
  const [snapX, setSnapX] = useState<number | null>(null);
  const [snapY, setSnapY] = useState<number | null>(null);

  const dragRef = useRef<{
    mode: HandleId | 'move';
    startClientX: number;
    startClientY: number;
    orig: PhotoLayerTransform;
    origFontSize?: number;
    startAngle: number;
  } | null>(null);

  if (!isTransformableLayer(layer)) return null;

  const t = layer.transform;
  const screenX = camera.panX + t.x * camera.zoom;
  const screenY = camera.panY + t.y * camera.zoom;
  const screenW = t.width * camera.zoom;
  const screenH = t.height * camera.zoom;
  const centerScreenX = screenX + screenW * 0.5;
  const centerScreenY = screenY + screenH * 0.5;

  const startDrag = (mode: HandleId | 'move', e: React.PointerEvent) => {
    const parentRect = (e.currentTarget.closest('[data-photo-stage]') as HTMLElement)?.getBoundingClientRect();
    const relX = parentRect ? e.clientX - parentRect.left : e.clientX;
    const relY = parentRect ? e.clientY - parentRect.top : e.clientY;

    // When clicking the body of a lower layer (e.g. main image), let higher layers (like Text) win!
    if (mode === 'move' && onTrySelectHigherLayer && parentRect) {
      const docX = (relX - camera.panX) / Math.max(0.01, camera.zoom);
      const docY = (relY - camera.panY) / Math.max(0.01, camera.zoom);
      if (onTrySelectHigherLayer(docX, docY)) {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
    }

    if (layer.locked) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const startAngle = Math.atan2(relY - centerScreenY, relX - centerScreenX);
    dragRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      orig: { ...t },
      origFontSize: layer.kind === 'text' ? layer.textData?.fontSize : undefined,
      startAngle,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const dxDoc = (e.clientX - d.startClientX) / Math.max(0.01, camera.zoom);
    const dyDoc = (e.clientY - d.startClientY) / Math.max(0.01, camera.zoom);

    if (d.mode === 'move') {
      let nx = Math.round(d.orig.x + dxDoc);
      let ny = Math.round(d.orig.y + dyDoc);
      const snapThresh = 6 / Math.max(0.1, camera.zoom);
      let sx: number | null = null;
      let sy: number | null = null;

      const cx = nx + d.orig.width * 0.5;
      const cy = ny + d.orig.height * 0.5;
      if (Math.abs(cx - docWidth * 0.5) < snapThresh) {
        nx = Math.round(docWidth * 0.5 - d.orig.width * 0.5);
        sx = docWidth * 0.5;
      } else if (Math.abs(nx) < snapThresh) {
        nx = 0;
        sx = 0;
      }
      if (Math.abs(cy - docHeight * 0.5) < snapThresh) {
        ny = Math.round(docHeight * 0.5 - d.orig.height * 0.5);
        sy = docHeight * 0.5;
      } else if (Math.abs(ny) < snapThresh) {
        ny = 0;
        sy = 0;
      }

      setSnapX(sx);
      setSnapY(sy);
      setBadgeText(`X ${nx}  Y ${ny}`);
      onPreviewTransform({ x: nx, y: ny });
      return;
    }

    if (d.mode === 'rotate') {
      const parentRect = (e.currentTarget.closest('[data-photo-stage]') as HTMLElement)?.getBoundingClientRect();
      const relX = parentRect ? e.clientX - parentRect.left : e.clientX;
      const relY = parentRect ? e.clientY - parentRect.top : e.clientY;
      const curAngle = Math.atan2(relY - centerScreenY, relX - centerScreenX);
      let deg = d.orig.rotation + ((curAngle - d.startAngle) * 180) / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      deg = Math.round(deg * 10) / 10;
      setBadgeText(`${deg.toFixed(1)}°`);
      onPreviewTransform({ rotation: deg });
      return;
    }

    // Resize handle math (rotate drag delta into layer's local frame)
    const rad = (-d.orig.rotation * Math.PI) / 180;
    const ldx = dxDoc * Math.cos(rad) - dyDoc * Math.sin(rad);
    const ldy = dxDoc * Math.sin(rad) + dyDoc * Math.cos(rad);
    const aspect = d.orig.width / Math.max(1, d.orig.height);
    const lockAspect = e.shiftKey || ['nw', 'ne', 'se', 'sw'].includes(d.mode);

    let x = d.orig.x;
    let y = d.orig.y;
    let w = d.orig.width;
    let h = d.orig.height;

    if (d.mode.includes('e')) w = Math.max(8, d.orig.width + ldx);
    if (d.mode.includes('w')) {
      w = Math.max(8, d.orig.width - ldx);
      x = d.orig.x + (d.orig.width - w);
    }
    if (d.mode.includes('s')) h = Math.max(8, d.orig.height + ldy);
    if (d.mode.includes('n')) {
      h = Math.max(8, d.orig.height - ldy);
      y = d.orig.y + (d.orig.height - h);
    }

    if (lockAspect && ['nw', 'ne', 'se', 'sw'].includes(d.mode)) {
      const hFromW = w / aspect;
      if (d.mode.includes('n')) {
        y = d.orig.y + (d.orig.height - hFromW);
      }
      h = Math.max(8, hFromW);
    }

    const rw = Math.round(w);
    const rh = Math.round(h);
    if (layer.kind === 'text' && d.origFontSize && onScaleTextFontSize) {
      const scaleRatio = Math.max(w / Math.max(1, d.orig.width), h / Math.max(1, d.orig.height));
      const nextFontSize = Math.max(10, Math.min(600, Math.round(d.origFontSize * scaleRatio)));
      setBadgeText(`${nextFontSize} px`);
      onScaleTextFontSize(nextFontSize, Math.round(x), Math.round(y));
      return;
    }
    setBadgeText(`${rw} × ${rh} px`);
    onPreviewTransform({ x: Math.round(x), y: Math.round(y), width: rw, height: rh });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const label = d.mode === 'move' ? 'Move Layer' : d.mode === 'rotate' ? 'Rotate Layer' : 'Resize Layer';
    dragRef.current = null;
    setBadgeText(null);
    setSnapX(null);
    setSnapY(null);
    onCommitTransform(label);
  };

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
      {/* Smart Center / Edge Snap Guides */}
      {snapX !== null && (
        <div
          className="absolute top-0 bottom-0 w-px bg-[#9b81d4]/85"
          style={{ left: camera.panX + snapX * camera.zoom }}
        />
      )}
      {snapY !== null && (
        <div
          className="absolute left-0 right-0 h-px bg-[#9b81d4]/85"
          style={{ top: camera.panY + snapY * camera.zoom }}
        />
      )}

      {/* Transform Bounding Box */}
      <div
        onPointerDown={(e) => startDrag('move', e)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onDoubleClickLayer?.(layer);
        }}
        style={{
          left: screenX,
          top: screenY,
          width: Math.max(1, screenW),
          height: Math.max(1, screenH),
          transform: `rotate(${t.rotation}deg)`,
          transformOrigin: 'center center',
        }}
        className="pointer-events-auto absolute border border-[#9b81d4] cursor-move"
      >
        {/* Top rotation stem & circular handle */}
        <div className="absolute left-1/2 -top-[24px] -translate-x-1/2 flex flex-col items-center">
          <button
            type="button"
            aria-label="Rotate layer"
            onPointerDown={(e) => startDrag('rotate', e)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            className="w-[9px] h-[9px] rounded-full bg-white border-[1.5px] border-[#9b81d4] shadow-sm cursor-grab active:cursor-grabbing"
          />
          <div className="w-px h-[15px] bg-[#9b81d4]" />
        </div>

        {/* 8 crisp corner & edge handles */}
        {HANDLES.map((h) => (
          <div
            key={h.id}
            onPointerDown={(e) => startDrag(h.id, e)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            style={{ left: h.left, top: h.top, cursor: h.cursor }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-[7px] h-[7px] bg-white border border-[#9b81d4] shadow-sm"
          />
        ))}
      </div>

      {/* Floating live readout pill while transforming */}
      {badgeText && (
        <div
          style={{ left: centerScreenX, top: Math.max(10, screenY - 38) }}
          className="absolute -translate-x-1/2 px-2 py-0.5 rounded-[5px] bg-[#18181b]/95 border border-white/15 text-[10.5px] photo-tabular text-[#ececef] shadow-lg"
        >
          {badgeText}
        </div>
      )}
    </div>
  );
};
