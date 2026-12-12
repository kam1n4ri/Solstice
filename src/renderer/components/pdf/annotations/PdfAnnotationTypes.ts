export type AnnotationTool = 'select' | 'edit-text' | 'highlight' | 'text' | 'pen' | 'eraser';

export interface PdfPathAnnotation {
  id: string;
  type: 'pen';
  pageNumber: number;
  points: { xRatio: number; yRatio: number }[];
  color: string;
  width: number;
}

export interface PdfHighlightAnnotation {
  id: string;
  type: 'highlight';
  pageNumber: number;
  rect: {
    xRatio: number;
    yRatio: number;
    widthRatio: number;
    heightRatio: number;
  };
  color: string;
}

export interface PdfTextAnnotation {
  id: string;
  type: 'text';
  pageNumber: number;
  xRatio: number;
  yRatio: number;
  widthRatio?: number;
  text: string;
  fontSize: number;
  color: string;
}

export interface PdfLineRect {
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
}

export interface PdfTextEditAnnotation {
  id: string;
  type: 'text-edit';
  pageNumber: number;
  origXRatio: number;
  origYRatio: number;
  origWidthRatio: number;
  origHeightRatio: number;
  origLineRects?: PdfLineRect[];
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
  baselineOffsetRatio?: number;
  lineHeightRatio?: number;
  origText: string;
  newText: string;
  fontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono';
  bold: boolean;
  italic: boolean;
  color: string;
  bgColor: string;
}

export type PdfAnnotation =
  | PdfPathAnnotation
  | PdfHighlightAnnotation
  | PdfTextAnnotation
  | PdfTextEditAnnotation;

export const HIGHLIGHT_COLORS = [
  { id: 'amber', name: 'Amber', color: 'rgba(254, 240, 138, 0.55)', hex: '#fef08a', solid: '#d97706' },
  { id: 'emerald', name: 'Emerald', color: 'rgba(167, 243, 208, 0.55)', hex: '#a7f3d0', solid: '#059669' },
  { id: 'sky', name: 'Sky', color: 'rgba(186, 230, 253, 0.55)', hex: '#bae6fd', solid: '#0284c7' },
  { id: 'rose', name: 'Rose', color: 'rgba(254, 205, 211, 0.55)', hex: '#fecdd3', solid: '#e11d48' },
  { id: 'violet', name: 'Violet', color: 'rgba(233, 213, 255, 0.55)', hex: '#e9d5ff', solid: '#9333ea' },
];

export const PEN_COLORS = [
  { id: 'ink', name: 'Ink', hex: '#141416' },
  { id: 'slate', name: 'Slate', hex: '#334155' },
  { id: 'rose', name: 'Rose', hex: '#e11d48' },
  { id: 'indigo', name: 'Indigo', hex: '#4f46e5' },
  { id: 'sky', name: 'Sky', hex: '#0284c7' },
  { id: 'amber', name: 'Amber', hex: '#d97706' },
];

export const PEN_STROKE_WIDTHS = [
  { width: 1.5, label: 'Fine' },
  { width: 2.5, label: 'Medium' },
  { width: 4.5, label: 'Bold' },
  { width: 7, label: 'Heavy' },
];

export const TEXT_FONT_SIZES = [11, 14, 18, 24];
export const TEXT_SIZE_STEPS = [10, 11, 12, 14, 16, 18, 20, 24, 28, 32];
