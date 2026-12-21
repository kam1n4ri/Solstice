import React, { useEffect, useMemo, useRef } from 'react';
import { PhotoCamera } from './engine/photoMatrixUtils';
import { PhotoSelectionMask } from './engine/photoSelectionEngine';

interface PhotoSelectionOverlayProps {
  selection: PhotoSelectionMask | null;
  marqueeDraft: { x: number; y: number; w: number; h: number; shape: 'rect' | 'ellipse' } | null;
  lassoDraft: Array<{ x: number; y: number }> | null;
  camera: PhotoCamera;
  stageWidth: number;
  stageHeight: number;
}

/**
 * Crisp Photoshop/Affinity-style animated marching ants overlay for active selections,
 * plus live Marquee and Lasso previews while dragging.
 */
export const PhotoSelectionOverlay: React.FC<PhotoSelectionOverlayProps> = ({
  selection,
  marqueeDraft,
  lassoDraft,
  camera,
  stageWidth,
  stageHeight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Extract boundary pixel pairs once per selection change (never recomputed during pan/zoom!)
  const edgePixels = useMemo(() => {
    if (!selection || !selection.bounds) return null;
    const { width: w, height: h, data, bounds } = selection;
    const pts: number[] = [];
    const x0 = Math.max(0, bounds.x - 1);
    const y0 = Math.max(0, bounds.y - 1);
    const x1 = Math.min(w - 1, bounds.x + bounds.w);
    const y1 = Math.min(h - 1, bounds.y + bounds.h);

    for (let y = y0; y <= y1; y++) {
      const row = y * w;
      for (let x = x0; x <= x1; x++) {
        if (data[row + x] < 128) continue;
        const edge =
          x === 0 ||
          x === w - 1 ||
          y === 0 ||
          y === h - 1 ||
          data[row + x - 1] < 128 ||
          data[row + x + 1] < 128 ||
          data[row - w + x] < 128 ||
          data[row + w + x] < 128;
        if (edge) {
          pts.push(x, y);
        }
      }
    }
    return new Uint16Array(pts);
  }, [selection]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || stageWidth < 1 || stageHeight < 1) return;
    if (!edgePixels || edgePixels.length === 0 || !selection) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const cw = Math.max(1, Math.round(stageWidth * dpr));
    const ch = Math.max(1, Math.round(stageHeight * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scaleX = (selection.docWidth / Math.max(1, selection.width)) * camera.zoom * dpr;
    const scaleY = (selection.docHeight / Math.max(1, selection.height)) * camera.zoom * dpr;
    const panX = camera.panX * dpr;
    const panY = camera.panY * dpr;
    const dotSize = Math.max(1, Math.round(dpr));

    let phase = 0;
    const drawFrame = () => {
      ctx.clearRect(0, 0, cw, ch);
      const img = ctx.createImageData(cw, ch);
      const buf = img.data;

      for (let i = 0; i < edgePixels.length; i += 2) {
        const sx = Math.round(panX + edgePixels[i] * scaleX);
        const sy = Math.round(panY + edgePixels[i + 1] * scaleY);
        if (sx < 0 || sy < 0 || sx >= cw || sy >= ch) continue;
        const stripe = ((sx + sy + phase) >> 2) & 1;
        const val = stripe === 0 ? 255 : 18;
        for (let dy = 0; dy < dotSize && sy + dy < ch; dy++) {
          for (let dx = 0; dx < dotSize && sx + dx < cw; dx++) {
            const o = ((sy + dy) * cw + (sx + dx)) * 4;
            buf[o] = val;
            buf[o + 1] = val;
            buf[o + 2] = val;
            buf[o + 3] = 245;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    };

    drawFrame();
    const timer = window.setInterval(() => {
      phase = (phase + 1) & 255;
      drawFrame();
    }, 95);

    return () => window.clearInterval(timer);
  }, [edgePixels, selection, camera, stageWidth, stageHeight]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
      <canvas ref={canvasRef} className="w-full h-full block" />

      {marqueeDraft && (
        <div
          style={{
            left: camera.panX + marqueeDraft.x * camera.zoom,
            top: camera.panY + marqueeDraft.y * camera.zoom,
            width: Math.max(2, marqueeDraft.w * camera.zoom),
            height: Math.max(2, marqueeDraft.h * camera.zoom),
            borderRadius: marqueeDraft.shape === 'ellipse' ? '9999px' : '0px',
          }}
          className="absolute border border-dashed border-white shadow-[0_0_0_1px_rgba(0,0,0,0.7)]"
        />
      )}

      {lassoDraft && lassoDraft.length > 1 && (
        <svg className="absolute inset-0 w-full h-full">
          <polyline
            fill="rgba(143, 116, 201, 0.14)"
            stroke="#000000"
            strokeWidth="2.5"
            points={lassoDraft
              .map((p) => `${camera.panX + p.x * camera.zoom},${camera.panY + p.y * camera.zoom}`)
              .join(' ')}
          />
          <polyline
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.25"
            strokeDasharray="4 4"
            points={lassoDraft
              .map((p) => `${camera.panX + p.x * camera.zoom},${camera.panY + p.y * camera.zoom}`)
              .join(' ')}
          />
        </svg>
      )}
    </div>
  );
};
