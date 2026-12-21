import React, { useEffect, useRef } from 'react';
import { PhotoCamera } from './engine/photoMatrixUtils';

interface PhotoRulersProps {
  camera: PhotoCamera;
  viewWidth: number;
  viewHeight: number;
  cursorDocPos: { x: number; y: number } | null;
}

function chooseMajorStep(zoom: number): number {
  const minPx = 80;
  const raw = minPx / Math.max(0.01, zoom);
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
  for (const s of steps) {
    if (s >= raw) return s;
  }
  return 5000;
}

export const PhotoRulers: React.FC<PhotoRulersProps> = ({
  camera,
  viewWidth,
  viewHeight,
  cursorDocPos,
}) => {
  const topRef = useRef<HTMLCanvasElement>(null);
  const leftRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const dpr = window.devicePixelRatio || 1;
    const step = chooseMajorStep(camera.zoom);
    const subStep = step / 5;
    const size = 22;

    const topCanvas = topRef.current;
    if (topCanvas && viewWidth > 0) {
      topCanvas.width = Math.round(viewWidth * dpr);
      topCanvas.height = Math.round(size * dpr);
      const ctx = topCanvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.fillStyle = '#242427';
        ctx.fillRect(0, 0, viewWidth, size);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.fillStyle = '#848490';
        ctx.font = '9.5px Inter, system-ui, sans-serif';

        const minDocX = Math.floor(-camera.panX / camera.zoom / subStep) * subStep;
        const maxDocX = Math.ceil((viewWidth - camera.panX) / camera.zoom / subStep) * subStep;

        ctx.beginPath();
        for (let dx = minDocX; dx <= maxDocX; dx += subStep) {
          const sx = Math.round(camera.panX + dx * camera.zoom) + 0.5;
          if (sx < 0 || sx > viewWidth) continue;
          const isMajor = Math.abs(Math.round(dx / step) * step - dx) < 0.001;
          ctx.moveTo(sx, isMajor ? 11 : 16);
          ctx.lineTo(sx, size);
          if (isMajor) {
            ctx.fillText(String(Math.round(dx)), sx + 3, 9.5);
          }
        }
        ctx.stroke();

        if (cursorDocPos) {
          const cx = camera.panX + cursorDocPos.x * camera.zoom;
          if (cx >= 0 && cx <= viewWidth) {
            ctx.fillStyle = '#9b81d4';
            ctx.fillRect(cx - 0.5, 0, 1.2, size);
          }
        }
      }
    }

    const leftCanvas = leftRef.current;
    if (leftCanvas && viewHeight > 0) {
      leftCanvas.width = Math.round(size * dpr);
      leftCanvas.height = Math.round(viewHeight * dpr);
      const ctx = leftCanvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.fillStyle = '#242427';
        ctx.fillRect(0, 0, size, viewHeight);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.fillStyle = '#848490';
        ctx.font = '9.5px Inter, system-ui, sans-serif';

        const minDocY = Math.floor(-camera.panY / camera.zoom / subStep) * subStep;
        const maxDocY = Math.ceil((viewHeight - camera.panY) / camera.zoom / subStep) * subStep;

        ctx.beginPath();
        for (let dy = minDocY; dy <= maxDocY; dy += subStep) {
          const sy = Math.round(camera.panY + dy * camera.zoom) + 0.5;
          if (sy < 0 || sy > viewHeight) continue;
          const isMajor = Math.abs(Math.round(dy / step) * step - dy) < 0.001;
          ctx.moveTo(isMajor ? 13 : 17, sy);
          ctx.lineTo(size, sy);
          if (isMajor) {
            ctx.save();
            ctx.translate(9.5, sy - 3);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText(String(Math.round(dy)), 0, 0);
            ctx.restore();
          }
        }
        ctx.stroke();

        if (cursorDocPos) {
          const cy = camera.panY + cursorDocPos.y * camera.zoom;
          if (cy >= 0 && cy <= viewHeight) {
            ctx.fillStyle = '#9b81d4';
            ctx.fillRect(0, cy - 0.5, size, 1.2);
          }
        }
      }
    }
  }, [camera, viewWidth, viewHeight, cursorDocPos]);

  return (
    <>
      <div className="pointer-events-none absolute top-0 left-0 w-[22px] h-[22px] bg-[#242427] border-r border-b border-[#141416] z-20 flex items-center justify-center text-[8.5px] text-[#7a7a86]">
        px
      </div>
      <canvas
        ref={topRef}
        className="pointer-events-none absolute top-0 left-[22px] right-0 h-[22px] border-b border-[#141416] z-20"
        style={{ width: Math.max(0, viewWidth) }}
      />
      <canvas
        ref={leftRef}
        className="pointer-events-none absolute top-[22px] left-0 bottom-0 w-[22px] border-r border-[#141416] z-20"
        style={{ height: Math.max(0, viewHeight) }}
      />
    </>
  );
};
