export type SelectionCombineMode = 'replace' | 'add' | 'subtract';

export interface PhotoSelectionMask {
  width: number;
  height: number;
  docWidth: number;
  docHeight: number;
  data: Uint8Array;
  bounds: { x: number; y: number; w: number; h: number } | null;
}

const MAX_SEL_DIM = 2048;

export function computeSelectionSize(docW: number, docH: number): { w: number; h: number } {
  const scale = Math.min(1, MAX_SEL_DIM / Math.max(1, docW, docH));
  return {
    w: Math.max(1, Math.round(docW * scale)),
    h: Math.max(1, Math.round(docH * scale)),
  };
}

export function computeMaskBounds(
  data: Uint8Array,
  w: number,
  h: number
): { x: number; y: number; w: number; h: number } | null {
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (data[row + x] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function combineMasks(
  prev: PhotoSelectionMask | null,
  fresh: Uint8Array,
  w: number,
  h: number,
  docW: number,
  docH: number,
  mode: SelectionCombineMode
): PhotoSelectionMask | null {
  const out = new Uint8Array(w * h);
  const hasPrev = prev && prev.width === w && prev.height === h;
  if (mode === 'replace' || !hasPrev) {
    out.set(fresh);
  } else if (mode === 'add') {
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.max(prev.data[i], fresh[i]);
    }
  } else {
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.max(0, prev.data[i] - fresh[i]);
    }
  }
  const bounds = computeMaskBounds(out, w, h);
  if (!bounds) return null;
  return { width: w, height: h, docWidth: docW, docHeight: docH, data: out, bounds };
}

/** Fast separable 2-pass box blur to feather selection mask edges smoothly. */
export function featherMaskData(data: Uint8Array, w: number, h: number, radiusPx: number): Uint8Array {
  const r = Math.min(48, Math.round(radiusPx));
  if (r < 1) return data;
  const tmp = new Uint8Array(w * h);
  const out = new Uint8Array(w * h);
  const win = r * 2 + 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -r; k <= r; k++) {
      sum += data[row + Math.max(0, Math.min(w - 1, k))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = Math.round(sum / win);
      const addX = Math.min(w - 1, x + r + 1);
      const remX = Math.max(0, x - r);
      sum += data[row + addX] - data[row + remX];
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) {
      sum += tmp[Math.max(0, Math.min(h - 1, k)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = Math.round(sum / win);
      const addY = Math.min(h - 1, y + r + 1);
      const remY = Math.max(0, y - r);
      sum += tmp[addY * w + x] - tmp[remY * w + x];
    }
  }
  return out;
}

export function createMarqueeSelection(
  docW: number,
  docH: number,
  shape: 'rect' | 'ellipse',
  rectDoc: { x: number; y: number; w: number; h: number },
  combine: SelectionCombineMode,
  prev: PhotoSelectionMask | null,
  feather = 0
): PhotoSelectionMask | null {
  const { w, h } = computeSelectionSize(docW, docH);
  const sx = w / Math.max(1, docW);
  const sy = h / Math.max(1, docH);

  const x0 = Math.max(0, Math.floor(rectDoc.x * sx));
  const y0 = Math.max(0, Math.floor(rectDoc.y * sy));
  const x1 = Math.min(w - 1, Math.ceil((rectDoc.x + rectDoc.w) * sx));
  const y1 = Math.min(h - 1, Math.ceil((rectDoc.y + rectDoc.h) * sy));
  if (x1 <= x0 || y1 <= y0) return combine === 'replace' ? null : prev;

  let fresh: Uint8Array = new Uint8Array(w * h);
  if (shape === 'rect') {
    for (let y = y0; y <= y1; y++) {
      fresh.fill(255, y * w + x0, y * w + x1 + 1);
    }
  } else {
    const cx = (x0 + x1) * 0.5;
    const cy = (y0 + y1) * 0.5;
    const rx = Math.max(0.5, (x1 - x0) * 0.5);
    const ry = Math.max(0.5, (y1 - y0) * 0.5);
    for (let y = y0; y <= y1; y++) {
      const dy = (y - cy) / ry;
      const dy2 = dy * dy;
      if (dy2 > 1.05) continue;
      const row = y * w;
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / rx;
        const d = dx * dx + dy2;
        if (d <= 1) fresh[row + x] = 255;
      }
    }
  }

  if (feather > 0) fresh = featherMaskData(fresh, w, h, feather * sx);
  return combineMasks(prev, fresh, w, h, docW, docH, combine);
}

/** Exact scanline polygon rasterizer for freehand Lasso selections. */
export function createLassoSelection(
  docW: number,
  docH: number,
  pointsDoc: Array<{ x: number; y: number }>,
  combine: SelectionCombineMode,
  prev: PhotoSelectionMask | null,
  feather = 0
): PhotoSelectionMask | null {
  if (pointsDoc.length < 3) return combine === 'replace' ? null : prev;
  const { w, h } = computeSelectionSize(docW, docH);
  const sx = w / Math.max(1, docW);
  const sy = h / Math.max(1, docH);
  const pts = pointsDoc.map((p) => ({ x: p.x * sx, y: p.y * sy }));

  let minY = h;
  let maxY = 0;
  for (const p of pts) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const yStart = Math.max(0, Math.floor(minY));
  const yEnd = Math.min(h - 1, Math.ceil(maxY));

  let fresh: Uint8Array = new Uint8Array(w * h);
  const nodes: number[] = [];
  for (let y = yStart; y <= yEnd; y++) {
    nodes.length = 0;
    const scanY = y + 0.5;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const pi = pts[i];
      const pj = pts[j];
      if ((pi.y < scanY && pj.y >= scanY) || (pj.y < scanY && pi.y >= scanY)) {
        nodes.push(pi.x + ((scanY - pi.y) / (pj.y - pi.y)) * (pj.x - pi.x));
      }
    }
    nodes.sort((a, b) => a - b);
    const row = y * w;
    for (let i = 0; i + 1 < nodes.length; i += 2) {
      const x0 = Math.max(0, Math.floor(nodes[i]));
      const x1 = Math.min(w - 1, Math.ceil(nodes[i + 1]));
      if (x1 >= x0) fresh.fill(255, row + x0, row + x1 + 1);
    }
  }

  if (feather > 0) fresh = featherMaskData(fresh, w, h, feather * sx);
  return combineMasks(prev, fresh, w, h, docW, docH, combine);
}

/**
 * Scanline Flood-Fill Magic Wand selection over a sampled RGBA buffer (contiguous or global).
 */
export function createMagicWandSelection(
  rgba: Uint8Array,
  rgbaW: number,
  rgbaH: number,
  docW: number,
  docH: number,
  seedDocX: number,
  seedDocY: number,
  tolerance: number,
  contiguous: boolean,
  combine: SelectionCombineMode,
  prev: PhotoSelectionMask | null,
  feather = 0
): PhotoSelectionMask | null {
  const seedX = Math.max(0, Math.min(rgbaW - 1, Math.floor((seedDocX / Math.max(1, docW)) * rgbaW)));
  const seedY = Math.max(0, Math.min(rgbaH - 1, Math.floor((seedDocY / Math.max(1, docH)) * rgbaH)));
  const seedOff = (seedY * rgbaW + seedX) * 4;
  const sr = rgba[seedOff];
  const sg = rgba[seedOff + 1];
  const sb = rgba[seedOff + 2];
  const sa = rgba[seedOff + 3];
  const tol = Math.max(0, Math.min(255, tolerance));

  const matches = (idx: number): boolean => {
    const o = idx * 4;
    return (
      Math.abs(rgba[o] - sr) <= tol &&
      Math.abs(rgba[o + 1] - sg) <= tol &&
      Math.abs(rgba[o + 2] - sb) <= tol &&
      Math.abs(rgba[o + 3] - sa) <= tol
    );
  };

  let raw = new Uint8Array(rgbaW * rgbaH);
  if (!contiguous) {
    for (let i = 0; i < raw.length; i++) {
      if (matches(i)) raw[i] = 255;
    }
  } else {
    const visited = new Uint8Array(rgbaW * rgbaH);
    const stack: number[] = [seedX, seedY];
    while (stack.length > 0) {
      const y = stack.pop()!;
      const x = stack.pop()!;
      let lx = x;
      const row = y * rgbaW;
      while (lx > 0 && !visited[row + lx - 1] && matches(row + lx - 1)) lx--;
      let rx = x;
      while (rx < rgbaW - 1 && !visited[row + rx + 1] && matches(row + rx + 1)) rx++;

      let spanAbove = false;
      let spanBelow = false;
      for (let cx = lx; cx <= rx; cx++) {
        const idx = row + cx;
        visited[idx] = 1;
        raw[idx] = 255;

        if (y > 0) {
          const up = (y - 1) * rgbaW + cx;
          const upMatch = !visited[up] && matches(up);
          if (!spanAbove && upMatch) {
            stack.push(cx, y - 1);
            spanAbove = true;
          } else if (spanAbove && !upMatch) {
            spanAbove = false;
          }
        }
        if (y < rgbaH - 1) {
          const dn = (y + 1) * rgbaW + cx;
          const dnMatch = !visited[dn] && matches(dn);
          if (!spanBelow && dnMatch) {
            stack.push(cx, y + 1);
            spanBelow = true;
          } else if (spanBelow && !dnMatch) {
            spanBelow = false;
          }
        }
      }
    }
  }

  // Resample onto canonical selection mask size if needed
  const { w, h } = computeSelectionSize(docW, docH);
  let fresh: Uint8Array;
  if (w === rgbaW && h === rgbaH) {
    fresh = raw;
  } else {
    fresh = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const sy = Math.min(rgbaH - 1, Math.floor((y / h) * rgbaH));
      for (let x = 0; x < w; x++) {
        const sx = Math.min(rgbaW - 1, Math.floor((x / w) * rgbaW));
        fresh[y * w + x] = raw[sy * rgbaW + sx];
      }
    }
  }

  if (feather > 0) fresh = featherMaskData(fresh, w, h, feather * (w / Math.max(1, docW)));
  return combineMasks(prev, fresh, w, h, docW, docH, combine);
}

export function selectAllMask(docW: number, docH: number): PhotoSelectionMask {
  const { w, h } = computeSelectionSize(docW, docH);
  const data = new Uint8Array(w * h).fill(255);
  return { width: w, height: h, docWidth: docW, docHeight: docH, data, bounds: { x: 0, y: 0, w, h } };
}

export function invertSelectionMask(mask: PhotoSelectionMask): PhotoSelectionMask | null {
  const data = new Uint8Array(mask.data.length);
  for (let i = 0; i < data.length; i++) {
    data[i] = 255 - mask.data[i];
  }
  const bounds = computeMaskBounds(data, mask.width, mask.height);
  if (!bounds) return null;
  return { ...mask, data, bounds };
}

/** Converts a selection mask into an RGBA canvas where RGB=white and Alpha=selection (for Painted Layer Masks). */
export function selectionToMaskCanvas(mask: PhotoSelectionMask): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = mask.width;
  canvas.height = mask.height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(mask.width, mask.height);
  for (let i = 0; i < mask.data.length; i++) {
    const v = mask.data[i];
    const o = i * 4;
    img.data[o] = v;
    img.data[o + 1] = v;
    img.data[o + 2] = v;
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
