import { PhotoTextStyle } from '@shared/types/photo';

let measureCanvas: HTMLCanvasElement | null = null;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCanvas) {
    measureCanvas = document.createElement('canvas');
  }
  return measureCanvas.getContext('2d');
}

/**
 * Measures exact unwrapped (point-text) or wrapped pixel dimensions of a Type Layer
 * so typing never clips words or hides lines in a scrolling box.
 */
export function measureTextLayerBounds(
  td: PhotoTextStyle,
  maxWidth?: number
): { width: number; height: number } {
  const ctx = getMeasureCtx();
  const lineH = td.fontSize * Math.max(0.8, td.lineHeight);
  const rawLines = (td.text || ' ').split('\n');

  if (!ctx) {
    const longest = Math.max(1, ...rawLines.map((l) => l.length));
    return {
      width: Math.max(40, Math.round(longest * td.fontSize * 0.62)),
      height: Math.max(
        Math.ceil(td.fontSize * 1.38),
        Math.ceil(Math.max(0, rawLines.length - 1) * lineH + td.fontSize * 1.38)
      ),
    };
  }

  ctx.font = `${td.italic ? 'italic ' : ''}${td.fontWeight} ${td.fontSize}px "${td.fontFamily}", Inter, sans-serif`;

  const measureLine = (str: string) =>
    ctx.measureText(str).width + Math.max(0, str.length - 1) * td.letterSpacing;

  const finalLines: string[] = [];
  if (maxWidth && maxWidth > 0) {
    for (const para of rawLines) {
      if (!para) {
        finalLines.push('');
        continue;
      }
      const words = para.split(' ');
      let cur = '';
      for (const word of words) {
        const cand = cur ? `${cur} ${word}` : word;
        if (measureLine(cand) > maxWidth && cur) {
          finalLines.push(cur);
          cur = word;
        } else {
          cur = cand;
        }
      }
      finalLines.push(cur);
    }
  } else {
    finalLines.push(...rawLines);
  }

  let widest = 0;
  for (const l of finalLines) {
    widest = Math.max(widest, measureLine(l));
  }

  const width = maxWidth
    ? Math.max(40, Math.round(maxWidth))
    : Math.max(Math.round(td.fontSize * 1.4), Math.ceil(widest + td.fontSize * 0.35));
  // Line height adjusts spacing BETWEEN lines; the last line always keeps full descender height (y, p, g, q)
  const sampleMetrics = ctx.measureText('Mgypqj');
  const glyphFullHeight = Math.max(
    td.fontSize * 1.36,
    (sampleMetrics.actualBoundingBoxAscent || td.fontSize * 0.85) +
      (sampleMetrics.actualBoundingBoxDescent || td.fontSize * 0.35) +
      td.fontSize * 0.16
  );
  const height = Math.ceil(Math.max(0, finalLines.length - 1) * lineH + glyphFullHeight);
  return { width, height };
}
