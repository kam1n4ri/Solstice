import { PhotoLayerTransform } from '@shared/types/photo';
import { PhotoSelectionMask } from './photoSelectionEngine';
import { DirtyRect } from './PhotoGpuTiles';

export interface BrushSettings {
  size: number; // 2..400 px in document coords
  hardness: number; // 0..100%
  opacity: number; // 1..100%
}

function buildBrushTipCanvas(sizePx: number, hardnessPct: number, color: string): HTMLCanvasElement {
  const dim = Math.max(2, Math.ceil(sizePx));
  const c = document.createElement('canvas');
  c.width = dim;
  c.height = dim;
  const ctx = c.getContext('2d')!;
  const r = dim * 0.5;
  const innerStop = Math.max(0, Math.min(0.96, hardnessPct / 100));

  const grad = ctx.createRadialGradient(r, r, r * innerStop, r, r, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  // Use hex alpha 0 for matching edge color so soft brushes never darken when fading
  if (color.startsWith('#') && color.length === 7) {
    const cr = parseInt(color.slice(1, 3), 16) || 0;
    const cg = parseInt(color.slice(3, 5), 16) || 0;
    const cb = parseInt(color.slice(5, 7), 16) || 0;
    const softGrad = ctx.createRadialGradient(r, r, r * innerStop, r, r, r);
    softGrad.addColorStop(0, `rgba(${cr},${cg},${cb},1)`);
    softGrad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    ctx.fillStyle = softGrad;
  } else {
    ctx.fillStyle = grad;
  }
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function buildSelectionClipCanvas(
  selection: PhotoSelectionMask,
  targetW: number,
  targetH: number,
  layerTransform?: PhotoLayerTransform
): HTMLCanvasElement {
  // First create mask in selection pixel space
  const selC = document.createElement('canvas');
  selC.width = selection.width;
  selC.height = selection.height;
  const sctx = selC.getContext('2d')!;
  const img = sctx.createImageData(selection.width, selection.height);
  for (let i = 0; i < selection.data.length; i++) {
    const o = i * 4;
    img.data[o] = 255;
    img.data[o + 1] = 255;
    img.data[o + 2] = 255;
    img.data[o + 3] = selection.data[i];
  }
  sctx.putImageData(img, 0, 0);

  // Project onto target canvas coordinates
  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext('2d')!;
  if (!layerTransform) {
    ctx.drawImage(selC, 0, 0, targetW, targetH);
    return out;
  }
  const scaleX = targetW / Math.max(1, layerTransform.width);
  const scaleY = targetH / Math.max(1, layerTransform.height);
  ctx.drawImage(
    selC,
    -layerTransform.x * scaleX,
    -layerTransform.y * scaleY,
    selection.docWidth * scaleX,
    selection.docHeight * scaleY
  );
  return out;
}

/**
 * Smooth 60fps stroke accumulator:
 * - Accumulates dabs into an offscreen stroke canvas at 100% alpha so semi-transparent
 *   strokes never build ugly overlapping circles along a single drag.
 * - Clips seamlessly to any active Selection mask.
 */
export class PhotoBrushStrokeSession {
  public readonly outCanvas: HTMLCanvasElement;
  private baseCanvas: HTMLCanvasElement;
  private strokeCanvas: HTMLCanvasElement;
  private clippedStrokeCanvas: HTMLCanvasElement | null = null;
  private selectionClip: HTMLCanvasElement | null = null;
  private tipCanvas: HTMLCanvasElement;
  private tipRadius: number;
  private spacing: number;
  private opacity01: number;
  private mode: 'brush' | 'eraser';
  private isMaskPaint: boolean;
  private lastX: number | null = null;
  private lastY: number | null = null;
  private remainder = 0;

  constructor(opts: {
    baseCanvas: HTMLCanvasElement;
    sizePx: number;
    hardness: number;
    opacity: number;
    color: string;
    mode: 'brush' | 'eraser';
    isMaskPaint: boolean;
    selection?: PhotoSelectionMask | null;
    layerTransform?: PhotoLayerTransform;
  }) {
    this.baseCanvas = opts.baseCanvas;
    const w = opts.baseCanvas.width;
    const h = opts.baseCanvas.height;

    this.outCanvas = document.createElement('canvas');
    this.outCanvas.width = w;
    this.outCanvas.height = h;
    this.outCanvas.getContext('2d')!.drawImage(this.baseCanvas, 0, 0);

    this.strokeCanvas = document.createElement('canvas');
    this.strokeCanvas.width = w;
    this.strokeCanvas.height = h;

    this.mode = opts.mode;
    this.isMaskPaint = opts.isMaskPaint;
    this.opacity01 = Math.max(0.01, Math.min(1, opts.opacity / 100));

    // In mask paint mode: Brush paints white (reveal) or black (hide) based on fg color; Eraser always paints black (hide)
    const tipColor = opts.isMaskPaint
      ? opts.mode === 'eraser'
        ? '#000000'
        : isDarkColor(opts.color)
          ? '#000000'
          : '#ffffff'
      : opts.mode === 'eraser'
        ? '#ffffff'
        : opts.color;

    const safeSize = Math.max(2, opts.sizePx);
    this.tipCanvas = buildBrushTipCanvas(safeSize, opts.hardness, tipColor);
    this.tipRadius = this.tipCanvas.width * 0.5;
    this.spacing = Math.max(1, safeSize * 0.14);

    if (opts.selection) {
      this.selectionClip = buildSelectionClipCanvas(opts.selection, w, h, opts.layerTransform);
      this.clippedStrokeCanvas = document.createElement('canvas');
      this.clippedStrokeCanvas.width = w;
      this.clippedStrokeCanvas.height = h;
    }
  }

  public addPoint(px: number, py: number): DirtyRect | null {
    const sctx = this.strokeCanvas.getContext('2d')!;
    const r = this.tipRadius + 2;
    const w = this.outCanvas.width;
    const h = this.outCanvas.height;
    const clampDirty = (x0: number, y0: number, x1: number, y1: number): DirtyRect | null => {
      const cx0 = Math.max(0, Math.floor(x0));
      const cy0 = Math.max(0, Math.floor(y0));
      const cx1 = Math.min(w, Math.ceil(x1));
      const cy1 = Math.min(h, Math.ceil(y1));
      if (cx1 <= cx0 || cy1 <= cy0) return null;
      return { x: cx0, y: cy0, w: cx1 - cx0, h: cy1 - cy0 };
    };

    if (this.lastX === null || this.lastY === null) {
      sctx.drawImage(this.tipCanvas, px - this.tipRadius, py - this.tipRadius);
      this.lastX = px;
      this.lastY = py;
      const dirty = clampDirty(px - r, py - r, px + r, py + r);
      if (dirty) this.compositeOutput(dirty);
      return dirty;
    }

    const dx = px - this.lastX;
    const dy = py - this.lastY;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.25) return null;

    let minX = Math.min(this.lastX, px) - r;
    let minY = Math.min(this.lastY, py) - r;
    let maxX = Math.max(this.lastX, px) + r;
    let maxY = Math.max(this.lastY, py) + r;

    let d = this.spacing - this.remainder;
    while (d <= dist) {
      const t = d / dist;
      const sx = this.lastX + dx * t;
      const sy = this.lastY + dy * t;
      sctx.drawImage(this.tipCanvas, sx - this.tipRadius, sy - this.tipRadius);
      d += this.spacing;
    }
    this.remainder = Math.max(0, dist - (d - this.spacing));
    this.lastX = px;
    this.lastY = py;
    const dirty = clampDirty(minX, minY, maxX, maxY);
    if (dirty) this.compositeOutput(dirty);
    return dirty;
  }

  private compositeOutput(dirty: DirtyRect): void {
    const octx = this.outCanvas.getContext('2d')!;
    const { x, y, w, h } = dirty;
    octx.save();
    octx.beginPath();
    octx.rect(x, y, w, h);
    octx.clip();
    octx.clearRect(x, y, w, h);
    octx.globalCompositeOperation = 'source-over';
    octx.globalAlpha = 1;
    octx.drawImage(this.baseCanvas, x, y, w, h, x, y, w, h);

    let strokeSrc: HTMLCanvasElement = this.strokeCanvas;
    if (this.selectionClip && this.clippedStrokeCanvas) {
      const cctx = this.clippedStrokeCanvas.getContext('2d')!;
      cctx.clearRect(x, y, w, h);
      cctx.globalCompositeOperation = 'source-over';
      cctx.drawImage(this.strokeCanvas, x, y, w, h, x, y, w, h);
      cctx.globalCompositeOperation = 'destination-in';
      cctx.drawImage(this.selectionClip, x, y, w, h, x, y, w, h);
      strokeSrc = this.clippedStrokeCanvas;
    }

    octx.globalAlpha = this.opacity01;
    octx.globalCompositeOperation =
      !this.isMaskPaint && this.mode === 'eraser' ? 'destination-out' : 'source-over';
    octx.drawImage(strokeSrc, x, y, w, h, x, y, w, h);
    octx.restore();
  }
}

function isDarkColor(hex: string): boolean {
  const c = hex.replace('#', '');
  if (c.length < 6) return false;
  const r = parseInt(c.slice(0, 2), 16) || 0;
  const g = parseInt(c.slice(2, 4), 16) || 0;
  const b = parseInt(c.slice(4, 6), 16) || 0;
  return r * 0.299 + g * 0.587 + b * 0.114 < 128;
}

export async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG encoding failed');
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Persists a canvas losslessly to `.assets/` using our native Rust background PNG encoder
 * (`photoSaveRgbaAssetRaw`) so mouse-up NEVER freezes the UI thread on 10MP+ images.
 */
export function persistCanvasLosslessAsync(
  assetId: string,
  canvas: HTMLCanvasElement,
  precomputedRgba?: Uint8Array
): void {
  window.setTimeout(() => {
    const w = canvas.width;
    const h = canvas.height;
    if (window.solsticeAPI?.photoSaveRgbaAssetRaw) {
      let rgba: Uint8Array;
      if (precomputedRgba) {
        rgba = precomputedRgba.slice();
      } else {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        const img = ctx.getImageData(0, 0, w, h);
        rgba = new Uint8Array(img.data.buffer.slice(0));
      }
      void window.solsticeAPI
        .photoSaveRgbaAssetRaw(assetId, rgba, w, h)
        .catch((err) => console.error('photoSaveRgbaAssetRaw failed:', assetId, err));
      return;
    }

    const clone = document.createElement('canvas');
    clone.width = w;
    clone.height = h;
    clone.getContext('2d')?.drawImage(canvas, 0, 0);
    void canvasToPngBytes(clone)
      .then((bytes) => window.solsticeAPI?.photoSaveAssetRaw?.(assetId, bytes))
      .catch((err) => console.error('photoSaveAssetRaw failed:', assetId, err));
  }, 120);
}

/** Erases only the selected region from a pixel layer canvas (returning a new canvas). */
export function clearSelectionFromLayerCanvas(
  baseCanvas: HTMLCanvasElement,
  transform: PhotoLayerTransform,
  selection: PhotoSelectionMask
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = baseCanvas.width;
  out.height = baseCanvas.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(baseCanvas, 0, 0);
  const clip = buildSelectionClipCanvas(selection, out.width, out.height, transform);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.drawImage(clip, 0, 0);
  return out;
}

/** Copies only the selected pixels from a pixel layer into a tight trimmed transparent canvas. */
export function extractSelectionFromLayerCanvas(
  baseCanvas: HTMLCanvasElement,
  transform: PhotoLayerTransform,
  selection: PhotoSelectionMask
): { canvas: HTMLCanvasElement; x: number; y: number; width: number; height: number } | null {
  if (!selection.bounds) return null;
  const full = document.createElement('canvas');
  full.width = baseCanvas.width;
  full.height = baseCanvas.height;
  const fctx = full.getContext('2d')!;
  fctx.drawImage(baseCanvas, 0, 0);
  const clip = buildSelectionClipCanvas(selection, full.width, full.height, transform);
  fctx.globalCompositeOperation = 'destination-in';
  fctx.drawImage(clip, 0, 0);

  // Compute tight crop bounds in layer pixel space from selection bounds
  const sxToDoc = selection.docWidth / Math.max(1, selection.width);
  const syToDoc = selection.docHeight / Math.max(1, selection.height);
  const docX0 = selection.bounds.x * sxToDoc;
  const docY0 = selection.bounds.y * syToDoc;
  const docW = selection.bounds.w * sxToDoc;
  const docH = selection.bounds.h * syToDoc;

  const pxPerDocX = baseCanvas.width / Math.max(1, transform.width);
  const pxPerDocY = baseCanvas.height / Math.max(1, transform.height);
  const lx0 = Math.max(0, Math.floor((docX0 - transform.x) * pxPerDocX));
  const ly0 = Math.max(0, Math.floor((docY0 - transform.y) * pxPerDocY));
  const lx1 = Math.min(baseCanvas.width, Math.ceil((docX0 + docW - transform.x) * pxPerDocX));
  const ly1 = Math.min(baseCanvas.height, Math.ceil((docY0 + docH - transform.y) * pxPerDocY));
  const cw = lx1 - lx0;
  const ch = ly1 - ly0;
  if (cw < 1 || ch < 1) return null;

  const trimmed = document.createElement('canvas');
  trimmed.width = cw;
  trimmed.height = ch;
  trimmed.getContext('2d')!.drawImage(full, lx0, ly0, cw, ch, 0, 0, cw, ch);

  return {
    canvas: trimmed,
    x: Math.round(transform.x + lx0 / pxPerDocX),
    y: Math.round(transform.y + ly0 / pxPerDocY),
    width: Math.max(1, Math.round(cw / pxPerDocX)),
    height: Math.max(1, Math.round(ch / pxPerDocY)),
  };
}
