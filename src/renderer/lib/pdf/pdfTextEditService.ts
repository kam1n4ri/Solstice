import { invoke } from '@tauri-apps/api/core';
import type {
  PdfLineRect,
  PdfTextEditAnnotation,
} from '@/components/pdf/annotations/PdfAnnotationTypes';

export interface PdfEditableTextBlock {
  id: string;
  pageNumber: number;
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
  baselineOffsetRatio: number;
  lineHeightRatio: number;
  lineRects: PdfLineRect[];
  text: string;
  fontSize: number;
  fontFamily: 'sans' | 'serif' | 'mono';
  bold: boolean;
  italic: boolean;
  color: string;
  bgColor: string;
}

const pageBlockCache = new WeakMap<Uint8Array, Map<number, PdfEditableTextBlock[]>>();

function hasTauri(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).__TAURI_INTERNALS__);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
    return bytes.buffer as ArrayBuffer;
  }
  return bytes.slice().buffer as ArrayBuffer;
}

/** Inspects editable existing text spans on one PDF page using native PDFium (cached per bytes instance). */
export async function inspectPdfPageText(
  pdfBytes: Uint8Array,
  pageNumber: number
): Promise<PdfEditableTextBlock[]> {
  if (!hasTauri() || !pdfBytes?.length || pageNumber < 1) return [];

  let byPage = pageBlockCache.get(pdfBytes);
  if (byPage?.has(pageNumber)) {
    return byPage.get(pageNumber) || [];
  }

  const blocks = await invoke<PdfEditableTextBlock[]>(
    'pdf_inspect_page_text',
    toArrayBuffer(pdfBytes),
    { headers: { 'x-page-number': String(pageNumber) } }
  );

  if (!byPage) {
    byPage = new Map<number, PdfEditableTextBlock[]>();
    pageBlockCache.set(pdfBytes, byPage);
  }
  byPage.set(pageNumber, blocks);
  return blocks;
}

/** Bakes existing-text replacements/deletions into real native PDF vector text via PDFium. */
export async function applyPdfTextEdits(
  pdfBytes: Uint8Array,
  edits: PdfTextEditAnnotation[]
): Promise<Uint8Array> {
  if (!hasTauri() || edits.length === 0) return pdfBytes;

  const jsonBytes = new TextEncoder().encode(JSON.stringify(edits));
  const packed = new Uint8Array(4 + jsonBytes.byteLength + pdfBytes.byteLength);
  const view = new DataView(packed.buffer);
  view.setUint32(0, jsonBytes.byteLength, false);
  packed.set(jsonBytes, 4);
  packed.set(pdfBytes, 4 + jsonBytes.byteLength);

  const out = await invoke<ArrayBuffer>('pdf_apply_text_edits', packed.buffer);
  return new Uint8Array(out);
}
