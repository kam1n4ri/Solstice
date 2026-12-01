import { useRef, useCallback } from 'react';
import { PhotoLayer, PhotoPaintLayer, PhotoProject } from './engine/photoTypes';
import { createPaintLayer } from './engine/photoDefaults';
import { getCachedImage, renderProjectToCanvas } from './engine/photoRenderer';

export function usePhotoBrushBuffer(
  project: PhotoProject,
  selectedLayerId: string | null,
  overlayCanvasRef: React.RefObject<HTMLCanvasElement>
) {
  const bufferCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetLayerRef = useRef<PhotoLayer | null>(null);
  const activeToolModeRef = useRef<'brush' | 'eraser'>('brush');

  const initStroke = useCallback(
    (toolMode: 'brush' | 'eraser', pt: { x: number; y: number }, size: number, color: string, opacity: number) => {
      activeToolModeRef.current = toolMode;
      const chosen = project.layers.find((l) => l.id === selectedLayerId);
      let target: PhotoLayer | null = null;
      if (chosen && (chosen.kind === 'paint' || chosen.kind === 'image')) {
        target = chosen;
      } else {
        target = project.layers.find((l) => l.kind === 'paint' || l.kind === 'image') || null;
      }
      if (!target) target = createPaintLayer('Paint Layer', project.width, project.height);
      targetLayerRef.current = target;

      const buf = document.createElement('canvas');
      buf.width = Math.max(1, Math.round(target.width));
      buf.height = Math.max(1, Math.round(target.height));
      const bctx = buf.getContext('2d');
      if (bctx) {
        const src = target.kind === 'paint' ? target.rasterDataUrl : target.kind === 'image' ? target.src : '';
        const img = src ? getCachedImage(src) : null;
        if (img) bctx.drawImage(img, 0, 0, buf.width, buf.height);
      }
      bufferCanvasRef.current = buf;

      const lx = pt.x - target.x;
      const ly = pt.y - target.y;
      if (bctx) {
        bctx.save();
        bctx.lineCap = 'round';
        bctx.lineJoin = 'round';
        bctx.lineWidth = size;
        bctx.globalAlpha = toolMode === 'eraser' ? 1 : opacity;
        bctx.globalCompositeOperation = toolMode === 'eraser' ? 'destination-out' : 'source-over';
        bctx.strokeStyle = color;
        bctx.beginPath();
        bctx.moveTo(lx, ly);
        bctx.lineTo(lx + 0.01, ly + 0.01);
        bctx.stroke();
        bctx.restore();
      }

      if (toolMode === 'brush') {
        const octx = overlayCanvasRef.current?.getContext('2d');
        if (octx) {
          octx.clearRect(0, 0, project.width, project.height);
          octx.save();
          octx.lineCap = 'round';
          octx.lineJoin = 'round';
          octx.lineWidth = size;
          octx.globalAlpha = opacity;
          octx.strokeStyle = color;
          octx.beginPath();
          octx.moveTo(pt.x, pt.y);
          octx.lineTo(pt.x + 0.01, pt.y + 0.01);
          octx.stroke();
          octx.restore();
        }
      }
    },
    [project, selectedLayerId, overlayCanvasRef]
  );

  const extendStroke = useCallback(
    (from: { x: number; y: number }, to: { x: number; y: number }, size: number, color: string, opacity: number) => {
      const target = targetLayerRef.current;
      const bctx = bufferCanvasRef.current?.getContext('2d');
      if (bctx && target) {
        bctx.save();
        bctx.lineCap = 'round';
        bctx.lineJoin = 'round';
        bctx.lineWidth = size;
        bctx.globalAlpha = activeToolModeRef.current === 'eraser' ? 1 : opacity;
        bctx.globalCompositeOperation = activeToolModeRef.current === 'eraser' ? 'destination-out' : 'source-over';
        bctx.strokeStyle = color;
        bctx.beginPath();
        bctx.moveTo(from.x - target.x, from.y - target.y);
        bctx.lineTo(to.x - target.x, to.y - target.y);
        bctx.stroke();
        bctx.restore();
      }
      if (activeToolModeRef.current === 'brush') {
        const octx = overlayCanvasRef.current?.getContext('2d');
        if (octx) {
          octx.save();
          octx.lineCap = 'round';
          octx.lineJoin = 'round';
          octx.lineWidth = size;
          octx.globalAlpha = opacity;
          octx.strokeStyle = color;
          octx.beginPath();
          octx.moveTo(from.x, from.y);
          octx.lineTo(to.x, to.y);
          octx.stroke();
          octx.restore();
        }
      }
    },
    [overlayCanvasRef]
  );

  const commitStroke = useCallback(
    (onCommitProject: (u: (p: PhotoProject) => PhotoProject, rec?: boolean) => void) => {
      const octx = overlayCanvasRef.current?.getContext('2d');
      if (octx) octx.clearRect(0, 0, project.width, project.height);
      const buf = bufferCanvasRef.current;
      const target = targetLayerRef.current;
      if (!buf || !target) return;
      const url = buf.toDataURL('image/png');
      bufferCanvasRef.current = null;
      targetLayerRef.current = null;
      onCommitProject((prev) => {
        const exists = prev.layers.some((l) => l.id === target.id);
        const updated: PhotoPaintLayer = { ...target, kind: 'paint', rasterDataUrl: url };
        return {
          ...prev,
          layers: exists ? prev.layers.map((l) => (l.id === target.id ? updated : l)) : [...prev.layers, updated],
        };
      }, true);
    },
    [overlayCanvasRef, project.width, project.height]
  );

  const sampleColorAt = useCallback(
    (pt: { x: number; y: number }): string | null => {
      const tmp = document.createElement('canvas');
      tmp.width = project.width;
      tmp.height = project.height;
      const tctx = tmp.getContext('2d');
      if (!tctx) return null;
      renderProjectToCanvas(tctx, project, { showCheckerboard: false });
      const sx = Math.max(0, Math.min(project.width - 1, Math.round(pt.x)));
      const sy = Math.max(0, Math.min(project.height - 1, Math.round(pt.y)));
      const data = tctx.getImageData(sx, sy, 1, 1).data;
      return `#${[data[0], data[1], data[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    },
    [project]
  );

  return { initStroke, extendStroke, commitStroke, sampleColorAt };
}
