export interface WatermarkOptions {
  type: 'text' | 'image';
  text: string;
  fontSize: number;
  opacity: number;
  rotation: number;
  colorHex: string;
  imagePath?: string;
  imageData?: Uint8Array;
  imageDataUrl?: string;
  imageFileName?: string;
  imageScale: number;
  xPercent: number;
  yPercent: number;
  pagesScope: 'all' | 'odd' | 'even' | 'range';
  customPages: string;
}

export interface WatermarkResultData {
  filePath: string;
  fileName: string;
  pageCount: number;
  fileSize: number;
  data: Uint8Array;
}

export const WATERMARK_PRESETS = [
  'CONFIDENTIAL',
  'DRAFT',
  'DO NOT COPY',
  'SAMPLE',
  'APPROVED',
  'INTERNAL',
];

export const SNAP_ANGLES = [-90, -45, 0, 45, 90, 180];

export const WATERMARK_COLORS = [
  { name: 'Slate', hex: '#64748b' },
  { name: 'Ink', hex: '#141416' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Blue', hex: '#0284c7' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Indigo', hex: '#4f46e5' },
  { name: 'Amber', hex: '#d97706' },
];
