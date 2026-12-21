import { PhotoLayer, PhotoLayerEffects, PhotoShapeData, PhotoTextStyle } from '@shared/types/photo';

export interface DynamicRasterResult {
  canvas: HTMLCanvasElement;
  padDocX: number;
  padDocY: number;
  thumbnailUrl: string;
}

function hexWithAlpha(hex: string, alpha01: number): string {
  const clean = hex.replace('#', '').trim();
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha01)).toFixed(3)})`;
}

export function computeEffectPadding(layerOrEffects?: PhotoLayer | PhotoLayerEffects): number {
  const isLayer = Boolean(layerOrEffects && 'kind' in layerOrEffects);
  const effects = isLayer ? (layerOrEffects as PhotoLayer).effects : (layerOrEffects as PhotoLayerEffects | undefined);
  const shapeStroke = isLayer ? (layerOrEffects as PhotoLayer).shapeData?.strokeWidth ?? 0 : 0;

  // Always reserve transparent margin so rotated quads anti-alias smoothly instead of clipping hard edges
  let pad = isLayer ? 12 : 0;
  if (shapeStroke > 0) {
    pad = Math.max(pad, Math.ceil(shapeStroke * 0.65 + 10));
  }
  if (effects?.dropShadow?.enabled) {
    const s = effects.dropShadow;
    pad = Math.max(pad, Math.ceil(s.blur * 2.2 + Math.max(Math.abs(s.offsetX), Math.abs(s.offsetY)) + 10));
  }
  if (effects?.outerGlow?.enabled) {
    pad = Math.max(pad, Math.ceil(effects.outerGlow.blur * 2.4 + 10));
  }
  if (effects?.stroke?.enabled) {
    pad = Math.max(pad, Math.ceil(effects.stroke.width + 10));
  }
  return Math.min(280, pad);
}

export function computeDynamicLayerKey(layer: PhotoLayer, fontTick: number): string {
  return JSON.stringify({
    k: layer.kind,
    w: Math.round(layer.transform.width),
    h: Math.round(layer.transform.height),
    f: layer.fillColor,
    t: layer.textData,
    s: layer.shapeData,
    g: layer.gradientData,
    fx: layer.effects,
    ft: fontTick,
  });
}

function drawTextLines(
  ctx: CanvasRenderingContext2D,
  td: PhotoTextStyle,
  boxW: number,
  mode: 'fill' | 'stroke'
): void {
  const fontStr = `${td.italic ? 'italic ' : ''}${td.fontWeight} ${td.fontSize}px "${td.fontFamily}", Inter, sans-serif`;
  ctx.font = fontStr;
  ctx.textBaseline = 'top';
  const lineH = td.fontSize * Math.max(0.8, td.lineHeight);
  const paragraphs = (td.text || '').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let cur = '';
    for (const word of words) {
      const candidate = cur ? `${cur} ${word}` : word;
      const measured = ctx.measureText(candidate).width + Math.max(0, candidate.length - 1) * td.letterSpacing;
      if (measured > boxW + 12 && cur) {
        lines.push(cur);
        cur = word;
      } else {
        cur = candidate;
      }
    }
    lines.push(cur);
  }

  const drawSingle = (line: string, y: number) => {
    const totalW =
      ctx.measureText(line).width + Math.max(0, line.length - 1) * td.letterSpacing;
    let startX = 0;
    if (td.align === 'center') startX = (boxW - totalW) * 0.5;
    else if (td.align === 'right') startX = boxW - totalW;

    if (Math.abs(td.letterSpacing) < 0.05) {
      if (mode === 'fill') ctx.fillText(line, startX, y);
      else ctx.strokeText(line, startX, y);
      return;
    }

    let x = startX;
    for (const ch of line) {
      if (mode === 'fill') ctx.fillText(ch, x, y);
      else ctx.strokeText(ch, x, y);
      x += ctx.measureText(ch).width + td.letterSpacing;
    }
  };

  lines.forEach((line, idx) => {
    drawSingle(line, idx * lineH);
  });
}

function traceShapePath(ctx: CanvasRenderingContext2D, sd: PhotoShapeData, w: number, h: number): void {
  // Trace exact shape bounds (0..w, 0..h); outer canvas padding prevents thick strokes from ever clipping
  const x = 0;
  const y = 0;
  const iw = Math.max(1, w);
  const ih = Math.max(1, h);

  ctx.beginPath();
  if (sd.shapeKind === 'rect') {
    const r = Math.min(sd.cornerRadius, iw * 0.5, ih * 0.5);
    ctx.roundRect(x, y, iw, ih, Math.max(0, r));
  } else if (sd.shapeKind === 'ellipse') {
    ctx.ellipse(x + iw * 0.5, y + ih * 0.5, iw * 0.5, ih * 0.5, 0, 0, Math.PI * 2);
  } else if (sd.shapeKind === 'line') {
    ctx.moveTo(x, y + ih * 0.5);
    ctx.lineTo(x + iw, y + ih * 0.5);
  } else if (sd.shapeKind === 'polygon') {
    const sides = Math.max(3, Math.min(12, Math.round(sd.sides || 6)));
    const cx = x + iw * 0.5;
    const cy = y + ih * 0.5;
    const rx = iw * 0.5;
    const ry = ih * 0.5;
    for (let i = 0; i < sides; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / sides;
      const px = cx + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (sd.shapeKind === 'path' && sd.pathPoints && sd.pathPoints.length >= 2) {
    const pts = sd.pathPoints;
    ctx.moveTo(x + pts[0].x * iw, y + pts[0].y * ih);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      ctx.bezierCurveTo(
        x + p0.outX * iw,
        y + p0.outY * ih,
        x + p1.inX * iw,
        y + p1.inY * ih,
        x + p1.x * iw,
        y + p1.y * ih
      );
    }
    if (sd.closed && pts.length >= 3) {
      const last = pts[pts.length - 1];
      const first = pts[0];
      ctx.bezierCurveTo(
        x + last.outX * iw,
        y + last.outY * ih,
        x + first.inX * iw,
        y + first.inY * ih,
        x + first.x * iw,
        y + first.y * ih
      );
      ctx.closePath();
    }
  }
}

function paintLayerCore(ctx: CanvasRenderingContext2D, layer: PhotoLayer, w: number, h: number): void {
  if (layer.kind === 'text' && layer.textData) {
    ctx.fillStyle = layer.textData.color;
    drawTextLines(ctx, layer.textData, w, 'fill');
    if (layer.effects?.stroke?.enabled && layer.effects.stroke.width > 0) {
      ctx.strokeStyle = hexWithAlpha(layer.effects.stroke.color, layer.effects.stroke.opacity / 100);
      ctx.lineWidth = layer.effects.stroke.width;
      ctx.lineJoin = 'round';
      drawTextLines(ctx, layer.textData, w, 'stroke');
    }
  } else if (layer.kind === 'shape' && layer.shapeData) {
    const sd = layer.shapeData;
    traceShapePath(ctx, sd, w, h);
    if (sd.fillEnabled && sd.shapeKind !== 'line') {
      ctx.fillStyle = sd.fillColor;
      ctx.fill();
    }
    if (sd.strokeWidth > 0) {
      ctx.strokeStyle = sd.strokeColor;
      ctx.lineWidth = sd.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    if (layer.effects?.stroke?.enabled && layer.effects.stroke.width > 0) {
      traceShapePath(ctx, sd, w, h);
      ctx.strokeStyle = hexWithAlpha(layer.effects.stroke.color, layer.effects.stroke.opacity / 100);
      ctx.lineWidth = layer.effects.stroke.width;
      ctx.stroke();
    }
  } else if (layer.kind === 'gradient' && layer.gradientData) {
    const gd = layer.gradientData;
    let grad: CanvasGradient;
    if (gd.gradientKind === 'radial') {
      const r = Math.hypot(w, h) * 0.5;
      grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(1, r));
    } else {
      const rad = ((gd.angle - 90) * Math.PI) / 180;
      const dx = Math.cos(rad) * w * 0.5;
      const dy = Math.sin(rad) * h * 0.5;
      grad = ctx.createLinearGradient(w * 0.5 - dx, h * 0.5 - dy, w * 0.5 + dx, h * 0.5 + dy);
    }
    for (const st of gd.stops) {
      grad.addColorStop(Math.max(0, Math.min(1, st.offset)), hexWithAlpha(st.color, st.opacity));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (layer.kind === 'solid') {
    ctx.fillStyle = layer.fillColor || '#ffffff';
    ctx.fillRect(0, 0, w, h);
    if (layer.effects?.stroke?.enabled && layer.effects.stroke.width > 0) {
      ctx.strokeStyle = hexWithAlpha(layer.effects.stroke.color, layer.effects.stroke.opacity / 100);
      ctx.lineWidth = layer.effects.stroke.width;
      ctx.strokeRect(0, 0, w, h);
    }
  }
}

/**
 * Rasterizes Text, Shape, Gradient (and their Drop Shadow / Outer Glow / Stroke fx)
 * at crisp full document resolution for GPU texture upload.
 */
export function rasterizeDynamicLayer(
  layer: PhotoLayer,
  maxTexSize = 2048
): DynamicRasterResult | null {
  const docW = Math.max(2, Math.round(layer.transform.width));
  const docH = Math.max(2, Math.round(layer.transform.height));
  const padDoc = computeEffectPadding(layer);
  const totalDocW = docW + padDoc * 2;
  const totalDocH = docH + padDoc * 2;

  // Supersample vector Text & Shapes up to 2x (within GPU max texture size) for razor-sharp edges
  const maxScale = layer.kind === 'text' || layer.kind === 'shape' ? 2 : 1;
  const scale = Math.min(maxScale, maxTexSize / Math.max(1, totalDocW, totalDocH));
  const outW = Math.max(2, Math.round(totalDocW * scale));
  const outH = Math.max(2, Math.round(totalDocH * scale));

  // 1. Render crisp core layer inside full padded bounds so thick strokes & rotated edges NEVER clip!
  const coreCanvas = document.createElement('canvas');
  coreCanvas.width = outW;
  coreCanvas.height = outH;
  const coreCtx = coreCanvas.getContext('2d');
  if (!coreCtx) return null;
  coreCtx.scale(scale, scale);
  coreCtx.translate(padDoc, padDoc);
  paintLayerCore(coreCtx, layer, docW, docH);

  // 2. Composite padded canvas with Drop Shadow & Outer Glow
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  const fx = layer.effects;

  if (fx?.outerGlow?.enabled) {
    outCtx.save();
    outCtx.shadowColor = hexWithAlpha(fx.outerGlow.color, fx.outerGlow.opacity / 100);
    outCtx.shadowBlur = fx.outerGlow.blur * scale;
    outCtx.shadowOffsetX = 0;
    outCtx.shadowOffsetY = 0;
    outCtx.drawImage(coreCanvas, 0, 0);
    outCtx.drawImage(coreCanvas, 0, 0);
    outCtx.restore();
  }

  if (fx?.dropShadow?.enabled) {
    outCtx.save();
    outCtx.shadowColor = hexWithAlpha(fx.dropShadow.color, fx.dropShadow.opacity / 100);
    outCtx.shadowBlur = fx.dropShadow.blur * scale;
    outCtx.shadowOffsetX = fx.dropShadow.offsetX * scale;
    outCtx.shadowOffsetY = fx.dropShadow.offsetY * scale;
    outCtx.drawImage(coreCanvas, 0, 0);
    outCtx.restore();
  }

  outCtx.drawImage(coreCanvas, 0, 0);

  // Build crisp miniature thumbnail for Layers panel
  const thumbCanvas = document.createElement('canvas');
  thumbCanvas.width = 72;
  thumbCanvas.height = 52;
  const tctx = thumbCanvas.getContext('2d');
  let thumbnailUrl = '';
  if (tctx) {
    const s = Math.min(72 / coreCanvas.width, 52 / coreCanvas.height);
    const dw = coreCanvas.width * s;
    const dh = coreCanvas.height * s;
    tctx.drawImage(coreCanvas, (72 - dw) * 0.5, (52 - dh) * 0.5, dw, dh);
    thumbnailUrl = thumbCanvas.toDataURL('image/png');
  }

  return {
    canvas: outCanvas,
    padDocX: padDoc,
    padDocY: padDoc,
    thumbnailUrl,
  };
}
