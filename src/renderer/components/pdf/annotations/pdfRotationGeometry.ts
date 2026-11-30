export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface NormalizedRect {
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
}

/** Normalizes any rotation angle (in degrees) to 0, 90, 180, or 270. */
export function normalizeAngle(deg: number): 0 | 90 | 180 | 270 {
  const snapped = (Math.round(deg / 90) * 90) % 360;
  const positive = (snapped + 360) % 360;
  if (positive === 90 || positive === 180 || positive === 270) return positive;
  return 0;
}

/** Maps a normalized point in base (0 deg) page space into a clockwise-rotated viewport. */
export function baseToViewport(bx: number, by: number, rotation: number): NormalizedPoint {
  switch (normalizeAngle(rotation)) {
    case 90:
      return { x: 1 - by, y: bx };
    case 180:
      return { x: 1 - bx, y: 1 - by };
    case 270:
      return { x: by, y: 1 - bx };
    default:
      return { x: bx, y: by };
  }
}

/** Maps a normalized point from a clockwise-rotated viewport back into base (0 deg) page space. */
export function viewportToBase(vx: number, vy: number, rotation: number): NormalizedPoint {
  switch (normalizeAngle(rotation)) {
    case 90:
      return { x: vy, y: 1 - vx };
    case 180:
      return { x: 1 - vx, y: 1 - vy };
    case 270:
      return { x: 1 - vy, y: vx };
    default:
      return { x: vx, y: vy };
  }
}

/** Transforms a base (0 deg) normalized rectangle into viewport coordinates for a given rotation. */
export function rectBaseToViewport(rect: NormalizedRect, rotation: number): NormalizedRect {
  const p1 = baseToViewport(rect.xRatio, rect.yRatio, rotation);
  const p2 = baseToViewport(rect.xRatio + rect.widthRatio, rect.yRatio + rect.heightRatio, rotation);
  return {
    xRatio: Math.min(p1.x, p2.x),
    yRatio: Math.min(p1.y, p2.y),
    widthRatio: Math.abs(p2.x - p1.x),
    heightRatio: Math.abs(p2.y - p1.y),
  };
}

/** Transforms a normalized rectangle into unrotated MediaBox coordinates for a page rotated by `angle`. */
export function rectViewportToBase(rect: NormalizedRect, angle: number): NormalizedRect {
  const p1 = viewportToBase(rect.xRatio, rect.yRatio, angle);
  const p2 = viewportToBase(rect.xRatio + rect.widthRatio, rect.yRatio + rect.heightRatio, angle);
  return {
    xRatio: Math.min(p1.x, p2.x),
    yRatio: Math.min(p1.y, p2.y),
    widthRatio: Math.abs(p2.x - p1.x),
    heightRatio: Math.abs(p2.y - p1.y),
  };
}
