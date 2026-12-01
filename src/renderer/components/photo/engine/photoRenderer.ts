import {
  PhotoAdjustments,
  PhotoLayer,
  PhotoProject,
  PhotoShapeLayer,
  PhotoTextLayer,
} from './photoTypes';

const decodedImageCache = new Map<string, HTMLImageElement>();

export function buildFilterString(adj: PhotoAdjustments): string {
  const parts: string[] = [];
  if (adj.brightness !== 100) parts.push(`brightness(${adj.brightness}%)`);
  if (adj.contrast !== 100) parts.push(`contrast(${adj.contrast}%)`);
  if (adj.saturation !== 100) parts.push(`saturate(${adj.saturation}%)`);
  if (adj.hue !== 0) parts.push(`hue-rotate(${adj.hue}deg)`);
  if (adj.sepia > 0) parts.push(`sepia(${adj.sepia}%)`);
  if (adj.blur > 0) parts.push(`blur(${adj.blur}px)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function getCachedImage(src: string, onReady?: () => void): HTMLImageElement | null {
  if (!src) return null;
  const existing = decodedImageCache.get(src);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) return existing;
    return null;
  }
  const img = new Image();
  decodedImageCache.set(src, img);
  img.onload = () => onReady?.();
  img.src = src;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function drawCheckerboard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const tile = 16;
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f8fafc';
  for (let y = 0; y < h; y += tile) {
    for (let x = 0; x < w; x += tile) {
      if ((Math.floor(x / tile) + Math.floor(y / tile)) % 2 === 0) {
        ctx.fillRect(x, y, tile, tile);
      }
    }
  }
}

function drawRoundedPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawShape(ctx: CanvasRenderingContext2D, layer: PhotoShapeLayer) {
  const { width: w, height: h } = layer;
  if (layer.shapeKind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (layer.shapeKind === 'pill') {
    drawRoundedPath(ctx, 0, 0, w, h, Math.min(w, h) / 2);
  } else if (layer.shapeKind === 'line') {
    drawRoundedPath(ctx, 0, 0, w, h, h / 2);
  } else {
    drawRoundedPath(ctx, 0, 0, w, h, layer.cornerRadius || 0);
  }

  if (layer.fillColor && layer.fillColor !== 'transparent') {
    ctx.fillStyle = layer.fillColor;
    ctx.fill();
  }
  if (layer.strokeWidth > 0 && layer.strokeColor) {
    ctx.lineWidth = layer.strokeWidth;
    ctx.strokeStyle = layer.strokeColor;
    ctx.stroke();
  }
}

function drawTextLayer(ctx: CanvasRenderingContext2D, layer: PhotoTextLayer) {
  ctx.font = `${layer.fontWeight} ${layer.fontSize}px ${layer.fontFamily}`;
  ctx.fillStyle = layer.color;
  ctx.textBaseline = 'top';
  ctx.textAlign = layer.textAlign;

  const lines = (layer.text || '').split('\n');
  const lineH = Math.round(layer.fontSize * 1.24);
  const anchorX =
    layer.textAlign === 'center' ? layer.width / 2 : layer.textAlign === 'right' ? layer.width : 0;

  lines.forEach((line, idx) => {
    ctx.fillText(line, anchorX, idx * lineH);
  });
}

function drawSingleLayer(
  ctx: CanvasRenderingContext2D,
  layer: PhotoLayer,
  onAsyncAssetReady?: () => void
) {
  if (!layer.visible || layer.opacity <= 0) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
  ctx.globalCompositeOperation = layer.blendMode;
  ctx.filter = buildFilterString(layer.adjustments);

  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  ctx.translate(cx, cy);
  if (layer.rotation) ctx.rotate((layer.rotation * Math.PI) / 180);
  ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
  ctx.translate(-layer.width / 2, -layer.height / 2);

  if (layer.kind === 'image') {
    const img = getCachedImage(layer.src, onAsyncAssetReady);
    if (img) ctx.drawImage(img, 0, 0, layer.width, layer.height);
  } else if (layer.kind === 'paint') {
    if (layer.rasterDataUrl) {
      const img = getCachedImage(layer.rasterDataUrl, onAsyncAssetReady);
      if (img) ctx.drawImage(img, 0, 0, layer.width, layer.height);
    }
  } else if (layer.kind === 'shape') {
    drawShape(ctx, layer);
  } else if (layer.kind === 'text') {
    drawTextLayer(ctx, layer);
  }

  ctx.filter = 'none';
  if (layer.adjustments.temperature !== 0) {
    const temp = layer.adjustments.temperature;
    ctx.fillStyle =
      temp > 0
        ? `rgba(255, 165, 80, ${Math.min(0.26, temp / 190)})`
        : `rgba(90, 175, 255, ${Math.min(0.26, -temp / 190)})`;
    ctx.fillRect(0, 0, layer.width, layer.height);
  }

  if (layer.adjustments.vignette > 0) {
    const rOuter = Math.hypot(layer.width, layer.height) * 0.55;
    const grad = ctx.createRadialGradient(
      layer.width / 2,
      layer.height / 2,
      rOuter * 0.35,
      layer.width / 2,
      layer.height / 2,
      rOuter
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, layer.adjustments.vignette / 110)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, layer.width, layer.height);
  }

  ctx.restore();
}

export function renderProjectToCanvas(
  ctx: CanvasRenderingContext2D,
  project: PhotoProject,
  options?: { showCheckerboard?: boolean; onAsyncAssetReady?: () => void }
) {
  const { width, height, background } = project;
  ctx.clearRect(0, 0, width, height);

  ctx.save();
  if ((project.cornerRadius || 0) > 0) {
    drawRoundedPath(ctx, 0, 0, width, height, project.cornerRadius || 0);
    ctx.clip();
  }

  if (background === 'transparent') {
    if (options?.showCheckerboard) {
      drawCheckerboard(ctx, width, height);
    }
  } else {
    ctx.fillStyle = background || '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  for (const layer of project.layers) {
    drawSingleLayer(ctx, layer, options?.onAsyncAssetReady);
  }
  ctx.restore();
}

export function exportProjectDataUrl(
  project: PhotoProject,
  mime: 'image/png' | 'image/jpeg' | 'image/webp'
): string {
  const canvas = document.createElement('canvas');
  canvas.width = project.width;
  canvas.height = project.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  if (mime === 'image/jpeg' && project.background === 'transparent') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, project.width, project.height);
  }
  renderProjectToCanvas(ctx, project, { showCheckerboard: false });
  return canvas.toDataURL(mime, 0.92);
}

export function generateThumbnailDataUrl(project: PhotoProject): string {
  const maxW = 480;
  const scale = Math.min(1, maxW / Math.max(1, project.width));
  const tw = Math.max(48, Math.round(project.width * scale));
  const th = Math.max(48, Math.round(project.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.save();
  ctx.scale(scale, scale);
  renderProjectToCanvas(ctx, project, { showCheckerboard: false });
  ctx.restore();
  return canvas.toDataURL('image/png', 0.85);
}
