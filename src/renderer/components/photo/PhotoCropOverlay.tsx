import React, { useRef } from 'react';
import { PhotoCamera } from './engine/photoMatrixUtils';
import { CropDraftState } from './PhotoOptionsBar';

interface PhotoCropOverlayProps {
  crop: CropDraftState;
  docWidth: number;
  docHeight: number;
  camera: PhotoCamera;
  onChangeCrop: (patch: Partial<CropDraftState>) => void;
  onApply: () => void;
  onCancel: () => void;
}

type CropHandle = 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

function parseAspectRatio(aspect: string, docW: number, docH: number): number | null {
  if (aspect === 'free') return null;
  if (aspect === 'original') return docW / Math.max(1, docH);
  const [a, b] = aspect.split(':').map(Number);
  return a > 0 && b > 0 ? a / b : null;
}

export const PhotoCropOverlay: React.FC<PhotoCropOverlayProps> = ({
  crop,
  docWidth,
  docHeight,
  camera,
  onChangeCrop,
  onApply,
  onCancel,
}) => {
  const dragRef = useRef<{
    handle: CropHandle;
    startX: number;
    startY: number;
    orig: CropDraftState;
  } | null>(null);

  const sx = camera.panX + crop.x * camera.zoom;
  const sy = camera.panY + crop.y * camera.zoom;
  const sw = crop.width * camera.zoom;
  const sh = crop.height * camera.zoom;

  const beginDrag = (handle: CropHandle, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { handle, startX: e.clientX, startY: e.clientY, orig: { ...crop } };
  };

  const onMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    e.stopPropagation();
    const dx = (e.clientX - d.startX) / Math.max(0.01, camera.zoom);
    const dy = (e.clientY - d.startY) / Math.max(0.01, camera.zoom);
    const ratio = parseAspectRatio(crop.aspect, docWidth, docHeight);

    let { x, y, width, height } = d.orig;
    if (d.handle === 'move') {
      x = Math.max(0, Math.min(docWidth - width, x + dx));
      y = Math.max(0, Math.min(docHeight - height, y + dy));
      onChangeCrop({ x: Math.round(x), y: Math.round(y) });
      return;
    }

    if (d.handle.includes('e')) width = Math.max(16, Math.min(docWidth - x, d.orig.width + dx));
    if (d.handle.includes('w')) {
      const nextX = Math.max(0, Math.min(d.orig.x + d.orig.width - 16, d.orig.x + dx));
      width = d.orig.width + (d.orig.x - nextX);
      x = nextX;
    }
    if (d.handle.includes('s')) height = Math.max(16, Math.min(docHeight - y, d.orig.height + dy));
    if (d.handle.includes('n')) {
      const nextY = Math.max(0, Math.min(d.orig.y + d.orig.height - 16, d.orig.y + dy));
      height = d.orig.height + (d.orig.y - nextY);
      y = nextY;
    }

    if (ratio) {
      height = Math.max(16, Math.min(docHeight - y, width / ratio));
      width = height * ratio;
    }

    onChangeCrop({
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    });
  };

  const onUp = () => {
    dragRef.current = null;
  };

  const handles: Array<{ id: CropHandle; left: string; top: string; cursor: string }> = [
    { id: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
    { id: 'n', left: '50%', top: '0%', cursor: 'ns-resize' },
    { id: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
    { id: 'e', left: '100%', top: '50%', cursor: 'ew-resize' },
    { id: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
    { id: 's', left: '50%', top: '100%', cursor: 'ns-resize' },
    { id: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
    { id: 'w', left: '0%', top: '50%', cursor: 'ew-resize' },
  ];

  return (
    <div
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onApply();
        if (e.key === 'Escape') onCancel();
      }}
      className="pointer-events-none absolute inset-0 z-20 outline-none overflow-hidden"
    >
      {/* Crop Frame with dark outside mask via massive box-shadow */}
      <div
        onPointerDown={(e) => beginDrag('move', e)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        style={{
          left: sx,
          top: sy,
          width: Math.max(4, sw),
          height: Math.max(4, sh),
          boxShadow: '0 0 0 9999px rgba(10, 10, 12, 0.64)',
        }}
        className="pointer-events-auto absolute border border-white/90 cursor-move"
      >
        {crop.showThirds && (
          <>
            <div className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/30" />
            <div className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/30" />
            <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/30" />
            <div className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/30" />
          </>
        )}

        {handles.map((h) => (
          <div
            key={h.id}
            onPointerDown={(e) => beginDrag(h.id, e)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            style={{ left: h.left, top: h.top, cursor: h.cursor }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-[9px] h-[9px] rounded-[1px] bg-white border border-[#18181b] shadow"
          />
        ))}

        <div className="pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-[5px] bg-[#18181b]/95 border border-white/15 text-[10.5px] photo-tabular text-[#ececef] whitespace-nowrap shadow">
          {crop.width} × {crop.height} px
        </div>
      </div>
    </div>
  );
};
