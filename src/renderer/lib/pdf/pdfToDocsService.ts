import { invoke } from '@tauri-apps/api/core';

export interface PdfToDocsResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  pageCount?: number;
  blockCount?: number;
  imageCount?: number;
  error?: string;
}

function hasTauri(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).__TAURI_INTERNALS__);
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
    return bytes.buffer as ArrayBuffer;
  }
  return bytes.slice().buffer as ArrayBuffer;
}

/** Converts a PDF into a structured Solstice Docs document offline via native PDFium. */
export async function convertPdfToDocs(
  pdfBytes: Uint8Array,
  title: string
): Promise<PdfToDocsResult> {
  if (!hasTauri()) {
    return { success: false, error: 'Offline PDF-to-Docs conversion requires the Solstice desktop app.' };
  }
  return await invoke<PdfToDocsResult>(
    'pdf_convert_to_docs',
    toArrayBuffer(pdfBytes),
    { headers: { 'x-title': encodeURIComponent(title || 'Converted PDF') } }
  );
}

/** Opens a converted document path directly inside Solstice Docs. */
export async function openConvertedDocInDocs(filePath: string): Promise<void> {
  if (window.solsticeAPI?.openToolWindow) {
    await window.solsticeAPI.openToolWindow('docs', filePath);
  }
}
