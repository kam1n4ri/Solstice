import { PhotoBezierPoint, PhotoLayer } from '@shared/types/photo';
import { createLassoSelection, PhotoSelectionMask } from './photoSelectionEngine';
import { makeId } from '../state/photoDefaults';

/** Samples a cubic Bezier segment from p0 to p1 into `steps` smooth polyline points. */
export function sampleCubicSegment(
  p0: PhotoBezierPoint,
  p1: PhotoBezierPoint,
  steps = 20
): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    const x =
      mt2 * mt * p0.x +
      3 * mt2 * t * p0.outX +
      3 * mt * t2 * p1.inX +
      t2 * t * p1.x;
    const y =
      mt2 * mt * p0.y +
      3 * mt2 * t * p0.outY +
      3 * mt * t2 * p1.inY +
      t2 * t * p1.y;
    out.push({ x, y });
  }
  return out;
}

export function flattenBezierPath(
  points: PhotoBezierPoint[],
  closed: boolean,
  stepsPerSeg = 20
): Array<{ x: number; y: number }> {
  if (points.length < 2) return points.map((p) => ({ x: p.x, y: p.y }));
  const flat: Array<{ x: number; y: number }> = [];
  for (let i = 1; i < points.length; i++) {
    const seg = sampleCubicSegment(points[i - 1], points[i], stepsPerSeg);
    if (i > 1) seg.shift();
    flat.push(...seg);
  }
  if (closed && points.length >= 3) {
    const closing = sampleCubicSegment(points[points.length - 1], points[0], stepsPerSeg);
    closing.shift();
    flat.push(...closing);
  }
  return flat;
}

/**
 * Converts a drafted document-space Bezier Pen path into a crisp normalized Vector Shape Layer.
 */
export function buildPenShapeLayer(
  docPoints: PhotoBezierPoint[],
  closed: boolean,
  opts: { fillColor: string; strokeColor: string; strokeWidth: number; fillEnabled: boolean }
): PhotoLayer | null {
  if (docPoints.length < 2) return null;
  const flat = flattenBezierPath(docPoints, closed, 24);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of flat) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const width = Math.max(8, Math.ceil(maxX - minX));
  const height = Math.max(8, Math.ceil(maxY - minY));

  const normalized: PhotoBezierPoint[] = docPoints.map((p) => ({
    x: (p.x - minX) / width,
    y: (p.y - minY) / height,
    inX: (p.inX - minX) / width,
    inY: (p.inY - minY) / height,
    outX: (p.outX - minX) / width,
    outY: (p.outY - minY) / height,
  }));

  return {
    id: makeId('path'),
    name: closed ? 'Pen Shape' : 'Pen Path',
    kind: 'shape',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    parentId: null,
    shapeData: {
      shapeKind: 'path',
      fillColor: opts.fillColor,
      fillEnabled: closed && opts.fillEnabled,
      strokeColor: opts.strokeColor,
      strokeWidth: closed ? opts.strokeWidth : Math.max(4, opts.strokeWidth),
      cornerRadius: 0,
      sides: 0,
      pathPoints: normalized,
      closed,
    },
    transform: {
      x: Math.round(minX),
      y: Math.round(minY),
      width,
      height,
      rotation: 0,
      flipX: false,
      flipY: false,
    },
    mask: null,
  };
}

/** Converts a Bezier Pen path directly into a Selection Mask (marching ants). */
export function penPathToSelection(
  docW: number,
  docH: number,
  docPoints: PhotoBezierPoint[],
  feather = 0
): PhotoSelectionMask | null {
  if (docPoints.length < 3) return null;
  const flat = flattenBezierPath(docPoints, true, 24);
  return createLassoSelection(docW, docH, flat, 'replace', null, feather);
}
