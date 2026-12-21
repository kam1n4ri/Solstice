import { PhotoLayerTransform } from '@shared/types/photo';
import { PhotoSelectionMask } from './photoSelectionEngine';
import { DirtyRect } from './PhotoGpuTiles';

export type RetouchToolMode = 'heal' | 'clone' | 'blur' | 'sharpen';

function buildSelectionMaskBuffer(
  selection: PhotoSelectionMask | null | undefined,
  w: number,
  h: number,
  t: PhotoLayerTransform
): Uint8Array | null {
  if (!selection) return null;
  const selC = document.createElement('canvas');
  selC.width = selection.width;
  selC.height = selection.height;
  const sctx = selC.getContext('2d')!;
  const img = sctx.createImageData(selection.width, selection.height);
  for (let i = 0; i < selection.data.length; i++) {
    img.data[i * 4 + 3] = selection.data[i];
  }
  sctx.putImageData(img, 0, 0);

  const proj = document.createElement('canvas');
  proj.width = w;
  proj.height = h;
  const pctx = proj.getContext('2d')!;
  const sx = w / Math.max(1, t.width);
  const sy = h / Math.max(1, t.height);
  pctx.drawImage(selC, -t.x * sx, -t.y * sy, selection.docWidth * sx, selection.docHeight * sy);
  const data = pctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3];
  return out;
}

function softFalloff(distNorm: number, hardness01: number): number {
  if (distNorm >= 1) return 0;
  if (distNorm <= hardness01) return 1;
  const t = (distNorm - hardness01) / Math.max(0.001, 1 - hardness01);
  return 1 - t * t * (3 - 2 * t);
}

/** O(W*H) separable sliding-window box blur on a local RGB patch. */
function separableBoxBlurPatch(
  src: Uint8ClampedArray,
  pw: number,
  ph: number,
  radius: number
): Uint8ClampedArray {
  const r = Math.max(1, Math.min(20, radius));
  const tmp = new Uint8ClampedArray(pw * ph * 3);
  const out = new Uint8ClampedArray(pw * ph * 3);
  const win = r * 2 + 1;

  for (let y = 0; y < ph; y++) {
    let sr = 0, sg = 0, sb = 0;
    for (let k = -r; k <= r; k++) {
      const cx = Math.max(0, Math.min(pw - 1, k));
      const o = (y * pw + cx) * 3;
      sr += src[o];
      sg += src[o + 1];
      sb += src[o + 2];
    }
    for (let x = 0; x < pw; x++) {
      const dstO = (y * pw + x) * 3;
      tmp[dstO] = (sr / win) | 0;
      tmp[dstO + 1] = (sg / win) | 0;
      tmp[dstO + 2] = (sb / win) | 0;
      const addX = Math.min(pw - 1, x + r + 1);
      const remX = Math.max(0, x - r);
      const addO = (y * pw + addX) * 3;
      const remO = (y * pw + remX) * 3;
      sr += src[addO] - src[remO];
      sg += src[addO + 1] - src[remO + 1];
      sb += src[addO + 2] - src[remO + 2];
    }
  }

  for (let x = 0; x < pw; x++) {
    let sr = 0, sg = 0, sb = 0;
    for (let k = -r; k <= r; k++) {
      const cy = Math.max(0, Math.min(ph - 1, k));
      const o = (cy * pw + x) * 3;
      sr += tmp[o];
      sg += tmp[o + 1];
      sb += tmp[o + 2];
    }
    for (let y = 0; y < ph; y++) {
      const dstO = (y * pw + x) * 3;
      out[dstO] = (sr / win) | 0;
      out[dstO + 1] = (sg / win) | 0;
      out[dstO + 2] = (sb / win) | 0;
      const addY = Math.min(ph - 1, y + r + 1);
      const remY = Math.max(0, y - r);
      const addO = (addY * pw + x) * 3;
      const remO = (remY * pw + x) * 3;
      sr += tmp[addO] - tmp[remO];
      sg += tmp[addO + 1] - tmp[remO + 1];
      sb += tmp[addO + 2] - tmp[remO + 2];
    }
  }
  return out;
}

function mergeDirty(a: DirtyRect | null, b: DirtyRect): DirtyRect {
  if (!a) return b;
  const x0 = Math.min(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const x1 = Math.max(a.x + a.w, b.x + b.w);
  const y1 = Math.max(a.y + a.h, b.y + b.h);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/**
 * Pure-RAM Retouch Stroke Engine — zero HTML5 2D Canvas, zero putImageData, zero Cairo stalls!
 * Mutates `workData` directly and returns tiny `DirtyRect` bounds for direct WebGL2 texSubImage2D.
 */
export class PhotoRetouchStrokeSession {
  public readonly workData: Uint8ClampedArray;
  public readonly width: number;
  public readonly height: number;
  private srcData: Uint8ClampedArray;
  private selMask: Uint8Array | null;
  private mode: RetouchToolMode;
  private radius: number;
  private hardness01: number;
  private strength01: number;
  private cloneOffsetX: number;
  private cloneOffsetY: number;
  private spacing: number;
  private lastX: number | null = null;
  private lastY: number | null = null;
  private remainder = 0;

  constructor(opts: {
    rgbaData: Uint8ClampedArray;
    width: number;
    height: number;
    mode: RetouchToolMode;
    sizePx: number;
    hardness: number;
    strength: number;
    cloneOffsetPx?: { dx: number; dy: number };
    selection?: PhotoSelectionMask | null;
    layerTransform: PhotoLayerTransform;
  }) {
    this.width = opts.width;
    this.height = opts.height;
    this.workData = opts.rgbaData;
    // Only Spot Heal & Clone Stamp need an immutable pre-stroke source copy
    this.srcData =
      opts.mode === 'clone' || opts.mode === 'heal'
        ? new Uint8ClampedArray(opts.rgbaData)
        : opts.rgbaData;
    this.selMask = buildSelectionMaskBuffer(opts.selection, this.width, this.height, opts.layerTransform);

    this.mode = opts.mode;
    this.radius = Math.max(2, opts.sizePx * 0.5);
    this.hardness01 = Math.max(0, Math.min(0.95, opts.hardness / 100));
    this.strength01 = Math.max(0.05, Math.min(1, opts.strength / 100));
    this.cloneOffsetX = opts.cloneOffsetPx?.dx ?? 0;
    this.cloneOffsetY = opts.cloneOffsetPx?.dy ?? 0;
    const factor = opts.mode === 'blur' || opts.mode === 'sharpen' ? 0.55 : opts.mode === 'heal' ? 0.5 : 0.34;
    this.spacing = Math.max(2, this.radius * factor);
  }

  public getRgbaBytes(): Uint8Array {
    return new Uint8Array(this.workData.buffer, this.workData.byteOffset, this.workData.byteLength);
  }

  public addPoint(px: number, py: number): DirtyRect | null {
    let dirty: DirtyRect | null = null;
    if (this.lastX === null || this.lastY === null) {
      dirty = this.applyDab(px, py);
      this.lastX = px;
      this.lastY = py;
      return dirty;
    }

    const dx = px - this.lastX;
    const dy = py - this.lastY;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) return null;

    // Stretch step dynamically on fast mouse flicks so dabs always reach (px, py) cleanly
    // and `remainder` never overflows beyond `step`!
    const step = Math.max(this.spacing, dist / 10);
    let d = Math.max(0, step - Math.min(step * 0.95, this.remainder));
    while (d <= dist) {
      const t = d / dist;
      const r = this.applyDab(this.lastX + dx * t, this.lastY + dy * t);
      if (r) dirty = mergeDirty(dirty, r);
      d += step;
    }
    this.remainder = Math.max(0, Math.min(this.spacing * 0.95, dist - (d - step)));
    this.lastX = px;
    this.lastY = py;
    return dirty;
  }

  private applyDab(cx: number, cy: number): DirtyRect | null {
    if (this.mode === 'clone') return this.dabClone(cx, cy);
    if (this.mode === 'heal') return this.dabSpotHeal(cx, cy);
    return this.dabBlurOrSharpen(cx, cy, this.mode === 'sharpen');
  }

  private dabClone(cx: number, cy: number): DirtyRect | null {
    const r = this.radius;
    const r2 = r * r;
    const invR = 1 / r;
    const w = this.width;
    const h = this.height;
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y1 = Math.min(h - 1, Math.ceil(cy + r));
    if (x1 < x0 || y1 < y0) return null;

    const work = this.workData;
    const src = this.srcData;
    const sel = this.selMask;

    for (let y = y0; y <= y1; y++) {
      const sy = Math.round(y + this.cloneOffsetY);
      if (sy < 0 || sy >= h) continue;
      const dy = y - cy;
      const dy2 = dy * dy;
      const row = y * w;
      const srow = sy * w;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy2;
        if (d2 >= r2) continue;
        const sx = Math.round(x + this.cloneOffsetX);
        if (sx < 0 || sx >= w) continue;

        const idx = row + x;
        const selA = sel ? sel[idx] / 255 : 1;
        if (selA <= 0) continue;
        const wgt = softFalloff(Math.sqrt(d2) * invR, this.hardness01) * this.strength01 * selA;
        if (wgt <= 0.001) continue;

        const invW = 1 - wgt;
        const doff = idx * 4;
        const soff = (srow + sx) * 4;
        work[doff] = (work[doff] * invW + src[soff] * wgt) | 0;
        work[doff + 1] = (work[doff + 1] * invW + src[soff + 1] * wgt) | 0;
        work[doff + 2] = (work[doff + 2] * invW + src[soff + 2] * wgt) | 0;
        work[doff + 3] = (work[doff + 3] * invW + src[soff + 3] * wgt) | 0;
      }
    }
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  private dabSpotHeal(cx: number, cy: number): DirtyRect | null {
    const r = this.radius;
    const r2 = r * r;
    const invR = 1 / r;
    const w = this.width;
    const h = this.height;
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y1 = Math.min(h - 1, Math.ceil(cy + r));
    if (x1 < x0 || y1 < y0) return null;

    const work = this.workData;
    const src = this.srcData;
    const sel = this.selMask;

    let rimR = 0, rimG = 0, rimB = 0, rimCount = 0;
    const rimDist = r * 1.18;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rx = Math.round(cx + Math.cos(a) * rimDist);
      const ry = Math.round(cy + Math.sin(a) * rimDist);
      if (rx >= 0 && rx < w && ry >= 0 && ry < h) {
        const o = (ry * w + rx) * 4;
        rimR += work[o];
        rimG += work[o + 1];
        rimB += work[o + 2];
        rimCount++;
      }
    }
    if (rimCount === 0) return null;
    rimR /= rimCount;
    rimG /= rimCount;
    rimB /= rimCount;

    let bestOx = 0, bestOy = 0, bestScore = Infinity;
    let bestMeanR = rimR, bestMeanG = rimG, bestMeanB = rimB;
    const candDist = Math.max(6, r * 2.1);

    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const ox = Math.round(Math.cos(a) * candDist);
      const oy = Math.round(Math.sin(a) * candDist);
      const px = cx + ox;
      const py = cy + oy;
      if (px - r < 0 || py - r < 0 || px + r >= w || py + r >= h) continue;

      let mr = 0, mg = 0, mb = 0, cnt = 0;
      const step = Math.max(2, Math.floor(r * 0.5));
      const span = Math.floor(r * 0.65);
      for (let dy = -span; dy <= span; dy += step) {
        const sy = Math.max(0, Math.min(h - 1, Math.round(py + dy)));
        for (let dx = -span; dx <= span; dx += step) {
          const sx = Math.max(0, Math.min(w - 1, Math.round(px + dx)));
          const o = (sy * w + sx) * 4;
          mr += src[o];
          mg += src[o + 1];
          mb += src[o + 2];
          cnt++;
        }
      }
      if (cnt === 0) continue;
      mr /= cnt;
      mg /= cnt;
      mb /= cnt;
      const score = Math.abs(mr - rimR) + Math.abs(mg - rimG) + Math.abs(mb - rimB);
      if (score < bestScore) {
        bestScore = score;
        bestOx = ox;
        bestOy = oy;
        bestMeanR = mr;
        bestMeanG = mg;
        bestMeanB = mb;
      }
    }

    const deltaR = rimR - bestMeanR;
    const deltaG = rimG - bestMeanG;
    const deltaB = rimB - bestMeanB;
    const hard = Math.min(0.6, this.hardness01);

    for (let y = y0; y <= y1; y++) {
      const sy = Math.max(0, Math.min(h - 1, Math.round(y + bestOy)));
      const dy = y - cy;
      const dy2 = dy * dy;
      const row = y * w;
      const srow = sy * w;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy2;
        if (d2 >= r2) continue;
        const idx = row + x;
        const selA = sel ? sel[idx] / 255 : 1;
        if (selA <= 0) continue;
        const wgt = softFalloff(Math.sqrt(d2) * invR, hard) * this.strength01 * selA;
        if (wgt <= 0.001) continue;

        const sx = Math.max(0, Math.min(w - 1, Math.round(x + bestOx)));
        const soff = (srow + sx) * 4;
        const doff = idx * 4;
        const invW = 1 - wgt;
        const tr = Math.max(0, Math.min(255, src[soff] + deltaR));
        const tg = Math.max(0, Math.min(255, src[soff + 1] + deltaG));
        const tb = Math.max(0, Math.min(255, src[soff + 2] + deltaB));

        work[doff] = (work[doff] * invW + tr * wgt) | 0;
        work[doff + 1] = (work[doff + 1] * invW + tg * wgt) | 0;
        work[doff + 2] = (work[doff + 2] * invW + tb * wgt) | 0;
      }
    }
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  /**
   * Ultra-fast separable blur/sharpen on ONLY the local brush bounding box.
   * For huge brushes (>110px diameter), runs the blur kernel at 2x downsample (4x faster + creamier Gaussian!).
   */
  private dabBlurOrSharpen(cx: number, cy: number, sharpen: boolean): DirtyRect | null {
    const r = this.radius;
    const r2 = r * r;
    const invR = 1 / r;
    const w = this.width;
    const h = this.height;
    const ds = !sharpen && r > 55 ? 2 : 1;
    const kRad = sharpen ? 2 : Math.max(2, Math.min(10, Math.round((r * 0.1) / ds)));

    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(w - 1, Math.ceil(cx + r));
    const y1 = Math.min(h - 1, Math.ceil(cy + r));
    if (x1 < x0 || y1 < y0) return null;

    const margin = kRad * ds;
    const px0 = Math.max(0, x0 - margin);
    const py0 = Math.max(0, y0 - margin);
    const px1 = Math.min(w - 1, x1 + margin);
    const py1 = Math.min(h - 1, y1 + margin);
    const pw = Math.max(1, Math.ceil((px1 - px0 + 1) / ds));
    const ph = Math.max(1, Math.ceil((py1 - py0 + 1) / ds));

    const work = this.workData;
    const sel = this.selMask;
    const patchRgb = new Uint8ClampedArray(pw * ph * 3);
    if (ds === 2) {
      for (let y = 0; y < ph; y++) {
        const sy0 = Math.min(h - 1, py0 + y * 2);
        const sy1 = Math.min(h - 1, sy0 + 1);
        const r0 = sy0 * w;
        const r1 = sy1 * w;
        const dstRow = y * pw;
        for (let x = 0; x < pw; x++) {
          const sx0 = Math.min(w - 1, px0 + x * 2);
          const sx1 = Math.min(w - 1, sx0 + 1);
          const o00 = (r0 + sx0) * 4;
          const o10 = (r0 + sx1) * 4;
          const o01 = (r1 + sx0) * 4;
          const o11 = (r1 + sx1) * 4;
          const doff = (dstRow + x) * 3;
          patchRgb[doff] = (work[o00] + work[o10] + work[o01] + work[o11]) >> 2;
          patchRgb[doff + 1] = (work[o00 + 1] + work[o10 + 1] + work[o01 + 1] + work[o11 + 1]) >> 2;
          patchRgb[doff + 2] = (work[o00 + 2] + work[o10 + 2] + work[o01 + 2] + work[o11 + 2]) >> 2;
        }
      }
    } else {
      for (let y = 0; y < ph; y++) {
        const sy = Math.min(h - 1, py0 + y);
        const srcRow = sy * w;
        const dstRow = y * pw;
        for (let x = 0; x < pw; x++) {
          const sx = Math.min(w - 1, px0 + x);
          const so = (srcRow + sx) * 4;
          const doff = (dstRow + x) * 3;
          patchRgb[doff] = work[so];
          patchRgb[doff + 1] = work[so + 1];
          patchRgb[doff + 2] = work[so + 2];
        }
      }
    }

    const blurred = separableBoxBlurPatch(patchRgb, pw, ph, kRad);
    const hard = this.hardness01 * 0.45;
    const gain = sharpen ? 0.55 : 0.75;

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const dy2 = dy * dy;
      const row = y * w;
      const by = Math.min(ph - 1, ((y - py0) / ds) | 0);
      const brow = by * pw;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const d2 = dx * dx + dy2;
        if (d2 >= r2) continue;
        const idx = row + x;
        const selA = sel ? sel[idx] / 255 : 1;
        if (selA <= 0) continue;
        const wgt = softFalloff(Math.sqrt(d2) * invR, hard) * this.strength01 * selA * gain;
        if (wgt <= 0.001) continue;

        const bx = Math.min(pw - 1, ((x - px0) / ds) | 0);
        const po = (brow + bx) * 3;
        const doff = idx * 4;
        const invW = 1 - wgt;

        if (sharpen) {
          const origR = work[doff];
          const origG = work[doff + 1];
          const origB = work[doff + 2];
          const tr = Math.max(0, Math.min(255, origR + (origR - blurred[po]) * 1.45));
          const tg = Math.max(0, Math.min(255, origG + (origG - blurred[po + 1]) * 1.45));
          const tb = Math.max(0, Math.min(255, origB + (origB - blurred[po + 2]) * 1.45));
          work[doff] = (origR * invW + tr * wgt) | 0;
          work[doff + 1] = (origG * invW + tg * wgt) | 0;
          work[doff + 2] = (origB * invW + tb * wgt) | 0;
        } else {
          work[doff] = (work[doff] * invW + blurred[po] * wgt) | 0;
          work[doff + 1] = (work[doff + 1] * invW + blurred[po + 1] * wgt) | 0;
          work[doff + 2] = (work[doff + 2] * invW + blurred[po + 2] * wgt) | 0;
        }
      }
    }

    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
}
