import { LineCapStyle, PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import { PdfAnnotation } from './PdfAnnotationTypes';
import { normalizeAngle, viewportToBase, rectViewportToBase } from './pdfRotationGeometry';
import { drawTextAnnotationOnPage } from './pdfTextDrawHelper';

interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

const DEFAULT_HIGHLIGHT: RgbaColor = { r: 254 / 255, g: 240 / 255, b: 138 / 255, a: 0.55 };
const DEFAULT_PEN: RgbaColor = { r: 51 / 255, g: 65 / 255, b: 85 / 255, a: 0.95 };

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function parseColorToRgba(color: string | undefined, fallback: RgbaColor): RgbaColor {
  if (!color) return fallback;
  const trimmed = color.trim();

  const rgbaMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([0-9]*\.?[0-9]+))?\s*\)$/i
  );
  if (rgbaMatch) {
    const r = clamp01(Number(rgbaMatch[1]) / 255);
    const g = clamp01(Number(rgbaMatch[2]) / 255);
    const b = clamp01(Number(rgbaMatch[3]) / 255);
    const a = rgbaMatch[4] !== undefined ? clamp01(Number(rgbaMatch[4])) : fallback.a;
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b) && !Number.isNaN(a)) {
      return { r, g, b, a };
    }
  }

  if (trimmed.startsWith('#') || /^[0-9a-f]{3,8}$/i.test(trimmed)) {
    let clean = trimmed.replace('#', '');
    if (clean.length === 3 || clean.length === 4) {
      clean = clean.split('').map((c) => c + c).join('');
    }
    if (clean.length === 6 || clean.length === 8) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : fallback.a;
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b) && !Number.isNaN(a)) {
        return { r: clamp01(r / 255), g: clamp01(g / 255), b: clamp01(b / 255), a: clamp01(a) };
      }
    }
  }

  return fallback;
}

export async function embedAnnotationsIntoPdf(
  originalBytes: Uint8Array,
  annotations: PdfAnnotation[],
  rotationDelta: number = 0
): Promise<Uint8Array> {
  const cleanDelta = normalizeAngle(rotationDelta);
  if (annotations.length === 0 && cleanDelta === 0) {
    return originalBytes;
  }

  const pdfDoc = await PDFDocument.load(originalBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const hasText = annotations.some((a) => a.type === 'text');
  const textFont = hasText ? await pdfDoc.embedFont(StandardFonts.Helvetica) : null;

  for (const ann of annotations) {
    const pageIndex = ann.pageNumber - 1;
    if (pageIndex < 0 || pageIndex >= pages.length) continue;
    const page = pages[pageIndex];
    const { width, height } = page.getSize();
    const initialAngle = normalizeAngle(page.getRotation().angle);

    if (ann.type === 'highlight') {
      const mediaRect = rectViewportToBase(ann.rect, initialAngle);
      // PDF coordinates are (0,0) at bottom-left
      const x = mediaRect.xRatio * width;
      const y = height - (mediaRect.yRatio + mediaRect.heightRatio) * height;
      const w = mediaRect.widthRatio * width;
      const h = mediaRect.heightRatio * height;
      const { r, g, b, a } = parseColorToRgba(ann.color, DEFAULT_HIGHLIGHT);

      page.drawRectangle({
        x,
        y,
        width: w,
        height: h,
        color: rgb(r, g, b),
        opacity: a,
      });
    } else if (ann.type === 'pen' && ann.points.length >= 2) {
      const { r, g, b, a } = parseColorToRgba(ann.color, DEFAULT_PEN);
      const strokeOpacity = Math.min(a, 0.95);
      for (let i = 0; i < ann.points.length - 1; i++) {
        const p1 = viewportToBase(ann.points[i].xRatio, ann.points[i].yRatio, initialAngle);
        const p2 = viewportToBase(ann.points[i + 1].xRatio, ann.points[i + 1].yRatio, initialAngle);

        page.drawLine({
          start: { x: p1.x * width, y: height - p1.y * height },
          end: { x: p2.x * width, y: height - p2.y * height },
          thickness: ann.width || 2.5,
          color: rgb(r, g, b),
          opacity: strokeOpacity,
          lineCap: LineCapStyle.Round,
        });
      }
    } else if (ann.type === 'text' && textFont && ann.text.trim()) {
      const colorRgb = parseColorToRgba(ann.color, DEFAULT_PEN);
      await drawTextAnnotationOnPage(pdfDoc, page, textFont, ann, colorRgb);
    }
  }

  if (cleanDelta !== 0) {
    for (const page of pages) {
      const nextAngle = (normalizeAngle(page.getRotation().angle) + cleanDelta) % 360;
      page.setRotation(degrees(nextAngle));
    }
  }

  return await pdfDoc.save();
}
