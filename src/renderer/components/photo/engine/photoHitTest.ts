import { PhotoCropRect, PhotoLayer, PhotoSnapGuide } from './photoTypes';

export interface LayerHandleSet {
  nw: { x: number; y: number };
  ne: { x: number; y: number };
  se: { x: number; y: number };
  sw: { x: number; y: number };
  rot: { x: number; y: number };
  center: { x: number; y: number };
}

export function rotatePointAround(
  px: number,
  py: number,
  cx: number,
  cy: number,
  deg: number
): { x: number; y: number } {
  if (!deg) return { x: px, y: py };
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export function toLayerLocal(layer: PhotoLayer, px: number, py: number): { x: number; y: number } {
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const unrotated = rotatePointAround(px, py, cx, cy, -layer.rotation);
  return {
    x: unrotated.x - layer.x,
    y: unrotated.y - layer.y,
  };
}

export function hitTestLayers(layers: PhotoLayer[], px: number, py: number): PhotoLayer | null {
  for (let i = layers.length - 1; i >= 0; i -= 1) {
    const layer = layers[i];
    if (!layer.visible || layer.locked) continue;
    if (layer.kind === 'paint' && !layer.rasterDataUrl) continue;
    const local = toLayerLocal(layer, px, py);
    if (local.x >= -4 && local.x <= layer.width + 4 && local.y >= -4 && local.y <= layer.height + 4) {
      return layer;
    }
  }
  return null;
}

export function getLayerHandles(layer: PhotoLayer, zoom = 1): LayerHandleSet {
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  const rotOffset = Math.max(24, 28 / Math.max(0.25, zoom));
  return {
    nw: rotatePointAround(layer.x, layer.y, cx, cy, layer.rotation),
    ne: rotatePointAround(layer.x + layer.width, layer.y, cx, cy, layer.rotation),
    se: rotatePointAround(layer.x + layer.width, layer.y + layer.height, cx, cy, layer.rotation),
    sw: rotatePointAround(layer.x, layer.y + layer.height, cx, cy, layer.rotation),
    rot: rotatePointAround(cx, layer.y - rotOffset, cx, cy, layer.rotation),
    center: { x: cx, y: cy },
  };
}

export type HandleHit = 'nw' | 'ne' | 'se' | 'sw' | 'rot' | null;

export function hitTestHandles(
  layer: PhotoLayer,
  px: number,
  py: number,
  zoom: number
): HandleHit {
  const handles = getLayerHandles(layer, zoom);
  const radius = 12 / Math.max(0.2, zoom);
  const order: Array<'rot' | 'nw' | 'ne' | 'se' | 'sw'> = ['rot', 'nw', 'ne', 'se', 'sw'];
  for (const key of order) {
    const pt = handles[key];
    if (Math.hypot(px - pt.x, py - pt.y) <= radius) {
      return key;
    }
  }
  return null;
}

export function computeSnapPosition(
  rawX: number,
  rawY: number,
  width: number,
  height: number,
  canvasWidth: number,
  canvasHeight: number,
  threshold = 8
): { x: number; y: number; guides: PhotoSnapGuide[] } {
  const guides: PhotoSnapGuide[] = [];
  let x = rawX;
  let y = rawY;

  const midX = canvasWidth / 2;
  const midY = canvasHeight / 2;

  if (Math.abs(rawX) <= threshold) {
    x = 0;
    guides.push({ axis: 'x', position: 0 });
  } else if (Math.abs(rawX + width - canvasWidth) <= threshold) {
    x = canvasWidth - width;
    guides.push({ axis: 'x', position: canvasWidth });
  } else if (Math.abs(rawX + width / 2 - midX) <= threshold) {
    x = Math.round(midX - width / 2);
    guides.push({ axis: 'x', position: midX });
  }

  if (Math.abs(rawY) <= threshold) {
    y = 0;
    guides.push({ axis: 'y', position: 0 });
  } else if (Math.abs(rawY + height - canvasHeight) <= threshold) {
    y = canvasHeight - height;
    guides.push({ axis: 'y', position: canvasHeight });
  } else if (Math.abs(rawY + height / 2 - midY) <= threshold) {
    y = Math.round(midY - height / 2);
    guides.push({ axis: 'y', position: midY });
  }

  return { x, y, guides };
}

export function clampCropRect(
  rect: PhotoCropRect,
  canvasWidth: number,
  canvasHeight: number
): PhotoCropRect {
  const minSize = 24;
  const x = Math.max(0, Math.min(canvasWidth - minSize, Math.round(rect.x)));
  const y = Math.max(0, Math.min(canvasHeight - minSize, Math.round(rect.y)));
  const width = Math.max(minSize, Math.min(canvasWidth - x, Math.round(rect.width)));
  const height = Math.max(minSize, Math.min(canvasHeight - y, Math.round(rect.height)));
  return { x, y, width, height };
}
