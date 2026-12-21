import { CurvePoint, PhotoCurvesData } from '@shared/types/photo';

export const DEFAULT_CURVE_POINTS: CurvePoint[] = [
  { x: 0, y: 0 },
  { x: 1, y: 1 },
];

export function createDefaultCurves(): PhotoCurvesData {
  return {
    master: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    red: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    green: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    blue: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
  };
}

function sortAndClampPoints(points: CurvePoint[]): CurvePoint[] {
  if (!points || points.length === 0) return DEFAULT_CURVE_POINTS;
  const sorted = [...points]
    .map((p) => ({
      x: Math.max(0, Math.min(1, p.x)),
      y: Math.max(0, Math.min(1, p.y)),
    }))
    .sort((a, b) => a.x - b.x);

  // Deduplicate nearly identical x values
  const deduped: CurvePoint[] = [];
  for (const pt of sorted) {
    if (deduped.length > 0 && Math.abs(pt.x - deduped[deduped.length - 1].x) < 0.002) {
      deduped[deduped.length - 1] = pt;
    } else {
      deduped.push(pt);
    }
  }
  return deduped;
}

/**
 * Evaluates a monotone cubic Hermite spline (Fritsch-Carlson) for smooth, overshoot-free tone curves.
 */
export function buildChannelLut256(rawPoints: CurvePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  const pts = sortAndClampPoints(rawPoints);
  const n = pts.length;

  if (n === 1) {
    lut.fill(Math.round(pts[0].y * 255));
    return lut;
  }

  // Secant slopes
  const dx = new Float64Array(n - 1);
  const dy = new Float64Array(n - 1);
  const m = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = Math.max(1e-6, pts[i + 1].x - pts[i].x);
    dy[i] = pts[i + 1].y - pts[i].y;
    m[i] = dy[i] / dx[i];
  }

  // Tangents
  const t = new Float64Array(n);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      t[i] = 0;
    } else {
      t[i] = (m[i - 1] + m[i]) * 0.5;
    }
  }

  // Fritsch-Carlson monotonicity clamp
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-6) {
      t[i] = 0;
      t[i + 1] = 0;
    } else {
      const a = t[i] / m[i];
      const b = t[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        t[i] = tau * a * m[i];
        t[i + 1] = tau * b * m[i];
      }
    }
  }

  let seg = 0;
  for (let i = 0; i < 256; i++) {
    const x = i / 255;
    if (x <= pts[0].x) {
      lut[i] = Math.round(Math.max(0, Math.min(1, pts[0].y)) * 255);
      continue;
    }
    if (x >= pts[n - 1].x) {
      lut[i] = Math.round(Math.max(0, Math.min(1, pts[n - 1].y)) * 255);
      continue;
    }
    while (seg < n - 2 && x > pts[seg + 1].x) {
      seg++;
    }
    const h = dx[seg];
    const u = (x - pts[seg].x) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    const y = h00 * pts[seg].y + h10 * h * t[seg] + h01 * pts[seg + 1].y + h11 * h * t[seg + 1];
    lut[i] = Math.round(Math.max(0, Math.min(1, y)) * 255);
  }

  return lut;
}

/** Builds a combined 256x1 RGBA LUT texture (Master applied then per-channel R, G, B). */
export function buildCombinedCurvesRgba(curves: PhotoCurvesData): Uint8Array {
  const master = buildChannelLut256(curves.master);
  const red = buildChannelLut256(curves.red);
  const green = buildChannelLut256(curves.green);
  const blue = buildChannelLut256(curves.blue);
  const rgba = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const m = master[i];
    rgba[i * 4] = red[m];
    rgba[i * 4 + 1] = green[m];
    rgba[i * 4 + 2] = blue[m];
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}
