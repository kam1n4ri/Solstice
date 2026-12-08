import { PDFDocument, PDFFont, PDFPage, degrees, rgb } from 'pdf-lib';
import { PdfTextAnnotation } from './PdfAnnotationTypes';
import { normalizeAngle, viewportToBase } from './pdfRotationGeometry';

const SYMBOL_FALLBACKS: Record<string, string> = {
  '\u2018': "'", '\u2019': "'", '\u201C': '"', '\u201D': '"',
  '\u2013': '-', '\u2014': '--', '\u2026': '...', '\u00A0': ' ',
  '\u03B8': 'theta', '\u03C9': 'omega', '\u03C0': 'pi', '\u03BC': 'mu',
  '\u0394': 'Delta', '\u221A': 'sqrt', '\u00B2': '^2', '\u00B3': '^3',
  '\u2192': '->', '\u2248': '~=', '\u2264': '<=', '\u2265': '>=', '\u00D7': 'x',
};

export function normalizeWinAnsiPunctuation(input: string): string {
  return input
    .replace(/[\u2018\u2019\u201C\u201D\u2013\u2014\u2026\u00A0]/g, (ch) => SYMBOL_FALLBACKS[ch] || ' ');
}

export function sanitizeToWinAnsiSafe(input: string, font: PDFFont): string {
  const replaced = Array.from(normalizeWinAnsiPunctuation(input))
    .map((ch) => SYMBOL_FALLBACKS[ch] ?? ch)
    .join('');
  return Array.from(replaced)
    .filter((ch) => {
      if (ch === '\n' || ch === '\r') return true;
      try {
        font.encodeText(ch);
        return true;
      } catch {
        return false;
      }
    })
    .join('');
}

function isWinAnsiEncodable(text: string, font: PDFFont): boolean {
  try {
    for (const line of text.split('\n')) {
      font.encodeText(line);
    }
    return true;
  } catch {
    return false;
  }
}

function wrapWinAnsiLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const result: string[] = [];
  for (const rawLine of text.split('\n')) {
    if (!rawLine) {
      result.push('');
      continue;
    }
    const words = rawLine.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        current = candidate;
      } else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result;
}

function renderUnicodeTextPng(
  text: string,
  size: number,
  colorCss: string,
  maxWidth: number
): { bytes: Uint8Array; width: number; height: number } | null {
  if (typeof document === 'undefined') return null;
  const scale = 3;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const fontSpec = `400 ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.font = fontSpec;
  const lineHeight = size * 1.25;
  const wrapped: string[] = [];

  for (const para of text.split('\n')) {
    const words = para.split(' ');
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (!cur || ctx.measureText(next).width <= maxWidth) cur = next;
      else {
        wrapped.push(cur);
        cur = w;
      }
    }
    wrapped.push(cur);
  }

  const measuredW = Math.min(
    maxWidth,
    Math.max(12, ...wrapped.map((l) => Math.ceil(ctx.measureText(l).width)))
  );
  const totalH = Math.max(lineHeight, wrapped.length * lineHeight);

  canvas.width = Math.ceil(measuredW * scale);
  canvas.height = Math.ceil(totalH * scale);
  ctx.scale(scale, scale);
  ctx.font = fontSpec;
  ctx.fillStyle = colorCss;
  ctx.textBaseline = 'top';
  wrapped.forEach((line, i) => ctx.fillText(line, 0, i * lineHeight));

  const dataUrl = canvas.toDataURL('image/png');
  const b64 = dataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, width: measuredW, height: totalH };
}

export async function drawTextAnnotationOnPage(
  pdfDoc: PDFDocument,
  page: PDFPage,
  textFont: PDFFont,
  ann: PdfTextAnnotation,
  colorRgb: { r: number; g: number; b: number }
): Promise<void> {
  const { width, height } = page.getSize();
  const initialAngle = normalizeAngle(page.getRotation().angle);
  const pt = viewportToBase(ann.xRatio, ann.yRatio, initialAngle);
  const anchorX = pt.x * width;
  const anchorY = height - pt.y * height;
  const size = Math.max(8, ann.fontSize || 14);
  const lineStep = size * 1.25;
  const viewWidth = initialAngle === 90 || initialAngle === 270 ? height : width;
  const maxLineWidth = Math.max(48, (ann.widthRatio ?? 1 - ann.xRatio - 0.02) * viewWidth);

  const normalized = normalizeWinAnsiPunctuation(ann.text);
  if (!isWinAnsiEncodable(normalized, textFont)) {
    const png = renderUnicodeTextPng(ann.text, size, ann.color || '#141416', maxLineWidth);
    if (png) {
      const img = await pdfDoc.embedPng(png.bytes);
      let imgX = anchorX;
      let imgY = anchorY - png.height;
      if (initialAngle === 90) {
        imgX = anchorX + png.height;
        imgY = anchorY;
      } else if (initialAngle === 180) {
        imgX = anchorX;
        imgY = anchorY + png.height;
      } else if (initialAngle === 270) {
        imgX = anchorX - png.height;
        imgY = anchorY;
      }
      page.drawImage(img, {
        x: imgX,
        y: imgY,
        width: png.width,
        height: png.height,
        rotate: degrees(initialAngle),
      });
      return;
    }
  }

  const safeText = sanitizeToWinAnsiSafe(normalized, textFont);
  const lines = wrapWinAnsiLines(safeText, textFont, size, maxLineWidth);
  const baseDx = initialAngle === 90 ? size * 0.9 : initialAngle === 270 ? -size * 0.9 : 0;
  const baseDy = initialAngle === 0 ? -size * 0.9 : initialAngle === 180 ? size * 0.9 : 0;
  const stepDx = initialAngle === 90 ? lineStep : initialAngle === 270 ? -lineStep : 0;
  const stepDy = initialAngle === 0 ? -lineStep : initialAngle === 180 ? lineStep : 0;

  lines.forEach((line, idx) => {
    page.drawText(line, {
      x: anchorX + baseDx + idx * stepDx,
      y: anchorY + baseDy + idx * stepDy,
      size,
      font: textFont,
      color: rgb(colorRgb.r, colorRgb.g, colorRgb.b),
      rotate: degrees(initialAngle),
    });
  });
}
