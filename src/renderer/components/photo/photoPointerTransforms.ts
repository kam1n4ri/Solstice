import { PhotoCropRect, PhotoLayer } from './engine/photoTypes';
import { clampCropRect, computeSnapPosition, HandleHit } from './engine/photoHitTest';

export function resizeLayerFromDrag(
  orig: PhotoLayer,
  handle: Exclude<HandleHit, null | 'rot'>,
  dx: number,
  dy: number,
  keepRatio: boolean
): PhotoLayer {
  let { x, y, width, height } = orig;
  const aspect = orig.width / Math.max(1, orig.height);

  if (handle === 'se') {
    width = Math.max(24, orig.width + dx);
    height = keepRatio ? Math.round(width / aspect) : Math.max(24, orig.height + dy);
  } else if (handle === 'nw') {
    const nw = Math.max(24, orig.width - dx);
    const nh = keepRatio ? Math.round(nw / aspect) : Math.max(24, orig.height - dy);
    x = orig.x + (orig.width - nw);
    y = orig.y + (orig.height - nh);
    width = nw;
    height = nh;
  } else if (handle === 'ne') {
    const nw = Math.max(24, orig.width + dx);
    const nh = keepRatio ? Math.round(nw / aspect) : Math.max(24, orig.height - dy);
    y = orig.y + (orig.height - nh);
    width = nw;
    height = nh;
  } else if (handle === 'sw') {
    const nw = Math.max(24, orig.width - dx);
    const nh = keepRatio ? Math.round(nw / aspect) : Math.max(24, orig.height + dy);
    x = orig.x + (orig.width - nw);
    width = nw;
    height = nh;
  }

  return { ...orig, x, y, width, height };
}

export function moveLayerWithSnap(
  orig: PhotoLayer,
  dx: number,
  dy: number,
  canvasWidth: number,
  canvasHeight: number
) {
  const snapped = computeSnapPosition(
    orig.x + dx,
    orig.y + dy,
    orig.width,
    orig.height,
    canvasWidth,
    canvasHeight
  );
  return {
    layer: { ...orig, x: snapped.x, y: snapped.y },
    guides: snapped.guides,
  };
}

export function applyAspectCropDrag(
  startPt: { x: number; y: number },
  curPt: { x: number; y: number },
  cropAspect: string,
  canvasWidth: number,
  canvasHeight: number
): PhotoCropRect {
  let rw = Math.abs(curPt.x - startPt.x);
  let rh = Math.abs(curPt.y - startPt.y);
  if (cropAspect !== 'free') {
    const [aw, ah] = cropAspect.split(':').map(Number);
    if (aw > 0 && ah > 0) rh = Math.round((rw * ah) / aw);
  }
  const rx = curPt.x >= startPt.x ? startPt.x : startPt.x - rw;
  const ry = curPt.y >= startPt.y ? startPt.y : startPt.y - rh;
  return clampCropRect({ x: rx, y: ry, width: rw, height: rh }, canvasWidth, canvasHeight);
}
