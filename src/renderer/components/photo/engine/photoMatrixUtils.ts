import { PhotoLayerTransform } from '@shared/types/photo';

export interface PhotoCamera {
  panX: number; // CSS px of document (0,0) relative to viewport left
  panY: number; // CSS px of document (0,0) relative to viewport top
  zoom: number; // CSS px per document px (1 = 100%)
}

export function parseHexColor(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r, g, b, 1];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1;
    return [
      Number.isFinite(r) ? r : 0,
      Number.isFinite(g) ? g : 0,
      Number.isFinite(b) ? b : 0,
      Number.isFinite(a) ? a : 1,
    ];
  }
  return [1, 1, 1, 1];
}

/**
 * Column-major 3x3 matrix mapping WebGL NDC (-1..1) -> normalized document UV (0..1, top-left origin).
 */
export function buildNdcToDocMatrix(
  cam: PhotoCamera,
  viewW: number,
  viewH: number,
  docW: number,
  docH: number
): Float32Array {
  const safeZoom = Math.max(0.001, cam.zoom);
  const sx = viewW / (2 * safeZoom * Math.max(1, docW));
  const tx = (viewW * 0.5 - cam.panX) / (safeZoom * Math.max(1, docW));
  const sy = -viewH / (2 * safeZoom * Math.max(1, docH));
  const ty = (viewH * 0.5 - cam.panY) / (safeZoom * Math.max(1, docH));
  // Column-major order for GLSL mat3
  return new Float32Array([
    sx, 0, 0,
    0, sy, 0,
    tx, ty, 1,
  ]);
}

/**
 * Column-major 3x3 matrix mapping a unit tile quad (0..1, top-left origin) -> WebGL NDC (-1..1).
 */
export function buildTileToNdcMatrix(
  transform: PhotoLayerTransform,
  tileX: number,
  tileY: number,
  tileW: number,
  tileH: number,
  natW: number,
  natH: number,
  cam: PhotoCamera,
  viewW: number,
  viewH: number
): Float32Array {
  const safeNatW = Math.max(1, natW);
  const safeNatH = Math.max(1, natH);
  const flipX = transform.flipX ? -1 : 1;
  const flipY = transform.flipY ? -1 : 1;

  // Map tile u,v (0..1) -> layer local centered coords (px, py)
  const ux = (tileW / safeNatW) * transform.width * flipX;
  const bx = (tileX / safeNatW - 0.5) * transform.width * flipX;
  const vy = (tileH / safeNatH) * transform.height * flipY;
  const by = (tileY / safeNatH - 0.5) * transform.height * flipY;

  const rad = (transform.rotation * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const cx = transform.x + transform.width * 0.5;
  const cy = transform.y + transform.height * 0.5;

  // Document coordinates:
  // rx = (ux * c) * u + (-vy * s) * v + (cx + bx * c - by * s)
  // ry = (ux * s) * u + (vy * c) * v + (cy + bx * s + by * c)
  const rxU = ux * c;
  const rxV = -vy * s;
  const rx0 = cx + bx * c - by * s;

  const ryU = ux * s;
  const ryV = vy * c;
  const ry0 = cy + bx * s + by * c;

  // Document -> NDC
  const kX = (2 * cam.zoom) / Math.max(1, viewW);
  const kY = (-2 * cam.zoom) / Math.max(1, viewH);
  const offX = (2 * cam.panX) / Math.max(1, viewW) - 1;
  const offY = 1 - (2 * cam.panY) / Math.max(1, viewH);

  // Column-major 3x3
  return new Float32Array([
    rxU * kX, ryU * kY, 0,
    rxV * kX, ryV * kY, 0,
    rx0 * kX + offX, ry0 * kY + offY, 1,
  ]);
}
