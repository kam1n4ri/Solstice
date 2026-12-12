import type { PdfLineRect, PdfTextEditAnnotation } from './PdfAnnotationTypes';
import type { PdfEditableTextBlock } from '@/lib/pdf/pdfTextEditService';

export interface ActiveEditDraft {
  blockId: string;
  origText: string;
  origXRatio: number;
  origYRatio: number;
  origWidthRatio: number;
  origHeightRatio: number;
  origLineRects: PdfLineRect[];
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
  baselineOffsetRatio: number;
  lineHeightRatio: number;
  newText: string;
  fontSize: number;
  origFontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono';
  origFontFamily: 'sans' | 'serif' | 'mono';
  bold: boolean;
  origBold: boolean;
  italic: boolean;
  origItalic: boolean;
  color: string;
  originalColor: string;
  bgColor: string;
  isExistingAnnotation: boolean;
  customWidth?: boolean;
}

export const fontClassFor = (family: 'sans' | 'serif' | 'mono') =>
  family === 'serif' ? 'font-serif' : family === 'mono' ? 'font-mono' : 'font-sans';

/** Aligns CSS top-left text box to the exact PDF baseline so text stays steady on click. */
export function computeBaselineTopShiftPx(
  fontSize: number,
  scale: number,
  baselineOffsetRatio: number,
  lineHeightRatio: number
): number {
  const halfLeading = ((lineHeightRatio - 1) * 0.5) * fontSize * scale;
  const cssAscentFromTop = halfLeading + 0.8 * fontSize * scale;
  const pdfBaselineFromTop = baselineOffsetRatio * fontSize * scale;
  return pdfBaselineFromTop - cssAscentFromTop;
}

export function isEditDraftUnchanged(draft: ActiveEditDraft): boolean {
  return (
    draft.newText === draft.origText &&
    Math.abs(draft.xRatio - draft.origXRatio) < 0.0005 &&
    Math.abs(draft.yRatio - draft.origYRatio) < 0.0005 &&
    !draft.customWidth &&
    draft.fontSize === draft.origFontSize &&
    draft.fontFamily === draft.origFontFamily &&
    draft.bold === draft.origBold &&
    draft.italic === draft.origItalic &&
    draft.color.toLowerCase() === draft.originalColor.toLowerCase()
  );
}

export function buildTextEditPayload(
  pageNumber: number,
  draft: ActiveEditDraft
): PdfTextEditAnnotation {
  const longestLine = Math.max(
    ...draft.newText.split('\n').map((l) => l.length),
    1
  );
  const estRatio = Math.max(0.08, (longestLine * draft.fontSize * 0.54) / 600);
  const nextWidthRatio = draft.customWidth
    ? Math.max(0.06, Math.min(0.96 - draft.xRatio, draft.widthRatio))
    : Math.max(
        draft.widthRatio,
        draft.origWidthRatio,
        Math.min(0.95 - draft.xRatio, estRatio)
      );

  return {
    id: draft.blockId,
    type: 'text-edit',
    pageNumber,
    origXRatio: draft.origXRatio,
    origYRatio: draft.origYRatio,
    origWidthRatio: draft.origWidthRatio,
    origHeightRatio: draft.origHeightRatio,
    origLineRects: draft.origLineRects,
    xRatio: draft.xRatio,
    yRatio: draft.yRatio,
    widthRatio: nextWidthRatio,
    heightRatio: draft.heightRatio,
    baselineOffsetRatio: draft.baselineOffsetRatio,
    lineHeightRatio: draft.lineHeightRatio,
    origText: draft.origText,
    newText: draft.newText,
    fontSize: draft.fontSize,
    fontFamily: draft.fontFamily,
    bold: draft.bold,
    italic: draft.italic,
    color: draft.color,
    bgColor: draft.bgColor,
  };
}

/** Merges multiple detected blocks covered by a drag-select box into one unified editable block. */
export function mergeBlocksForSelection(
  blocks: PdfEditableTextBlock[],
  pageNumber: number
): PdfEditableTextBlock {
  const sorted = [...blocks].sort((a, b) =>
    Math.abs(a.yRatio - b.yRatio) > 0.01 ? a.yRatio - b.yRatio : a.xRatio - b.xRatio
  );
  const first = sorted[0];
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  const lineRects: PdfLineRect[] = [];

  for (const b of sorted) {
    minX = Math.min(minX, b.xRatio);
    minY = Math.min(minY, b.yRatio);
    maxX = Math.max(maxX, b.xRatio + b.widthRatio);
    maxY = Math.max(maxY, b.yRatio + b.heightRatio);
    if (b.lineRects?.length) lineRects.push(...b.lineRects);
    else {
      lineRects.push({
        xRatio: b.xRatio,
        yRatio: b.yRatio,
        widthRatio: b.widthRatio,
        heightRatio: b.heightRatio,
      });
    }
  }

  return {
    id: `p${pageNumber}:merge-${Date.now().toString(36)}`,
    pageNumber,
    xRatio: minX,
    yRatio: minY,
    widthRatio: Math.max(0.02, maxX - minX),
    heightRatio: Math.max(0.015, maxY - minY),
    baselineOffsetRatio: first.baselineOffsetRatio || 0.84,
    lineHeightRatio: first.lineHeightRatio || 1.24,
    lineRects,
    text: sorted.map((b) => b.text).join('\n'),
    fontSize: first.fontSize,
    fontFamily: first.fontFamily,
    bold: first.bold,
    italic: first.italic,
    color: first.color,
    bgColor: first.bgColor,
  };
}
