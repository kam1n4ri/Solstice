import { StampLogoPlacement } from '@shared/types/recipes';

export function readPlacementFromConfig(cfg: Record<string, unknown>): StampLogoPlacement {
  const sizePercent = Math.min(70, Math.max(2, Number(cfg.sizePercent ?? 12)));
  const opacity = Math.min(100, Math.max(5, Number(cfg.opacity ?? 100)));

  if (cfg.anchorX !== undefined || cfg.offsetXPercent !== undefined) {
    const ax = String(cfg.anchorX || 'right');
    const ay = String(cfg.anchorY || 'bottom');
    return {
      anchorX: ax === 'left' || ax === 'center' ? ax : 'right',
      anchorY: ay === 'top' || ay === 'center' ? ay : 'bottom',
      offsetXPercent: Math.min(100, Math.max(0, Number(cfg.offsetXPercent ?? 3))),
      offsetYPercent: Math.min(100, Math.max(0, Number(cfg.offsetYPercent ?? 2))),
      sizePercent,
      opacity,
    };
  }

  const legacy = String(cfg.anchor || 'bottom-right');
  const margin = Math.min(25, Math.max(0, Number(cfg.marginPercent ?? 3)));
  const anchorX: 'left' | 'center' | 'right' = legacy.endsWith('left')
    ? 'left'
    : legacy.endsWith('right')
      ? 'right'
      : 'center';
  const anchorY: 'top' | 'center' | 'bottom' = legacy.startsWith('top')
    ? 'top'
    : legacy.startsWith('bottom')
      ? 'bottom'
      : 'center';

  return {
    anchorX,
    anchorY,
    offsetXPercent: anchorX === 'center' ? 0 : margin,
    offsetYPercent: anchorY === 'center' ? 0 : margin,
    sizePercent,
    opacity,
  };
}

/** Exact pixel geometry matching Rust `recipes_logo::compute_stamp_geometry`. */
export function computeLogoBoxPx(
  frameW: number,
  frameH: number,
  logoW: number,
  logoH: number,
  p: StampLogoPlacement
): { x: number; y: number; drawW: number; drawH: number } {
  const safeW = Math.max(1, frameW);
  const safeH = Math.max(1, frameH);
  const lw = Math.max(1, logoW);
  const lh = Math.max(1, logoH);
  const shortEdge = Math.min(safeW, safeH);

  const desiredLong = Math.max(8, shortEdge * (Math.min(70, Math.max(2, p.sizePercent)) / 100));
  let scale = desiredLong / Math.max(lw, lh);
  if (lw * scale > safeW) scale = safeW / lw;
  if (lh * scale > safeH) scale = safeH / lh;

  const drawW = Math.min(safeW, Math.max(8, lw * scale));
  const drawH = Math.min(safeH, Math.max(8, lh * scale));

  const ox = shortEdge * (Math.min(100, Math.max(0, p.offsetXPercent)) / 100);
  const oy = shortEdge * (Math.min(100, Math.max(0, p.offsetYPercent)) / 100);
  const maxX = Math.max(0, safeW - drawW);
  const maxY = Math.max(0, safeH - drawH);

  const x =
    p.anchorX === 'left'
      ? Math.min(ox, maxX)
      : p.anchorX === 'center'
        ? maxX / 2
        : Math.max(0, maxX - ox);
  const y =
    p.anchorY === 'top'
      ? Math.min(oy, maxY)
      : p.anchorY === 'center'
        ? maxY / 2
        : Math.max(0, maxY - oy);

  return { x, y, drawW, drawH };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Converts a dragged pixel box back into edge-locked coordinates (with subtle magnetic center snapping). */
export function placementFromBoxPx(
  frameW: number,
  frameH: number,
  x: number,
  y: number,
  drawW: number,
  drawH: number,
  sizePercent: number,
  opacity: number,
  snapCenter = true
): StampLogoPlacement {
  const safeW = Math.max(1, frameW);
  const safeH = Math.max(1, frameH);
  const shortEdge = Math.min(safeW, safeH);

  const cx = Math.min(Math.max(0, x), Math.max(0, safeW - drawW));
  const cy = Math.min(Math.max(0, y), Math.max(0, safeH - drawH));

  const dLeft = cx;
  const dRight = Math.max(0, safeW - (cx + drawW));
  const dCenterX = Math.abs(cx + drawW / 2 - safeW / 2);

  let anchorX: 'left' | 'center' | 'right';
  let offsetXPercent: number;
  if (snapCenter && dCenterX <= safeW * 0.014) {
    anchorX = 'center';
    offsetXPercent = 0;
  } else if (dLeft <= dRight) {
    anchorX = 'left';
    offsetXPercent = round1((dLeft / shortEdge) * 100);
  } else {
    anchorX = 'right';
    offsetXPercent = round1((dRight / shortEdge) * 100);
  }

  const dTop = cy;
  const dBottom = Math.max(0, safeH - (cy + drawH));
  const dCenterY = Math.abs(cy + drawH / 2 - safeH / 2);

  let anchorY: 'top' | 'center' | 'bottom';
  let offsetYPercent: number;
  if (snapCenter && dCenterY <= safeH * 0.014) {
    anchorY = 'center';
    offsetYPercent = 0;
  } else if (dTop <= dBottom) {
    anchorY = 'top';
    offsetYPercent = round1((dTop / shortEdge) * 100);
  } else {
    anchorY = 'bottom';
    offsetYPercent = round1((dBottom / shortEdge) * 100);
  }

  return {
    anchorX,
    anchorY,
    offsetXPercent: Math.min(100, Math.max(0, offsetXPercent)),
    offsetYPercent: Math.min(100, Math.max(0, offsetYPercent)),
    sizePercent: round1(Math.min(70, Math.max(2, sizePercent))),
    opacity: Math.round(Math.min(100, Math.max(5, opacity))),
  };
}

export function describePlacement(p: StampLogoPlacement): string {
  const h =
    p.anchorX === 'center'
      ? 'Center'
      : `${p.offsetXPercent.toFixed(1)}% ${p.anchorX === 'left' ? 'L' : 'R'}`;
  const v =
    p.anchorY === 'center'
      ? 'Middle'
      : `${p.offsetYPercent.toFixed(1)}% ${p.anchorY === 'top' ? 'T' : 'B'}`;
  return `${h} · ${v} · Size ${p.sizePercent.toFixed(1)}%`;
}
