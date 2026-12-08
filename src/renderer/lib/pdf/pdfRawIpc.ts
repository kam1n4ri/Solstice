import { invoke } from '@tauri-apps/api/core';
import { PDFDocument } from 'pdf-lib';

export interface PdfSaveRawResult {
  success: boolean;
  canceled?: boolean;
  filePath?: string;
  fileName?: string;
  error?: string;
}

/** Normalizes supported binary inputs into a Uint8Array without JSON number-array conversion. */
export function toRawUint8Array(data: Uint8Array | number[] | string): Uint8Array {
  if (data instanceof Uint8Array) return data;
  if (Array.isArray(data)) return new Uint8Array(data);
  if (typeof data === 'string') {
    const base64Clean = data.includes(',') ? data.split(',')[1] : data;
    try {
      const binary = atob(base64Clean);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    } catch {
      return new TextEncoder().encode(data);
    }
  }
  return new Uint8Array(0);
}

export function encodeHeader(value?: string): string {
  return encodeURIComponent(value || '');
}

/** Repairs/normalizes quirky PDFs with QPDF if pdf-lib cannot parse them directly. */
export async function normalizePdfBytesWithQpdf(bytes: Uint8Array): Promise<Uint8Array> {
  const buf = await invoke<ArrayBuffer>('pdf_qpdf_normalize', bytes);
  return new Uint8Array(buf);
}

/** Loads a PDF with pdf-lib and transparently repairs damaged files via QPDF on parse failure. */
export async function loadPdfDocumentSafe(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch (firstErr) {
    try {
      const repaired = await normalizePdfBytesWithQpdf(bytes);
      return await PDFDocument.load(repaired, { ignoreEncryption: true });
    } catch {
      throw firstErr;
    }
  }
}

/** Reads any PDF file from disk directly as a raw ArrayBuffer over Tauri IPC. */
export async function readPdfBytesRaw(filePath: string): Promise<Uint8Array> {
  const buf = await invoke<ArrayBuffer>('pdf_read_file_raw', { filePath });
  return new Uint8Array(buf);
}

/** Saves a working PDF in ~/Documents/Solstice/PDFs/ using a raw binary request body. */
export async function savePdfBytesRaw(payload: {
  filePath?: string;
  fileName?: string;
  title?: string;
  data: Uint8Array | number[] | string;
}): Promise<PdfSaveRawResult> {
  const bytes = toRawUint8Array(payload.data);
  return await invoke<PdfSaveRawResult>('pdf_save_file_raw', bytes, {
    headers: {
      'x-file-path': encodeHeader(payload.filePath),
      'x-file-name': encodeHeader(payload.fileName),
      'x-title': encodeHeader(payload.title),
    },
  });
}

/** Prompts Export dialog and writes raw PDF bytes directly without JSON serialization. */
export async function exportPdfBytesRaw(
  data: Uint8Array | number[] | string,
  defaultName?: string
): Promise<PdfSaveRawResult> {
  const bytes = toRawUint8Array(data);
  return await invoke<PdfSaveRawResult>('pdf_export_file_raw', bytes, {
    headers: {
      'x-default-name': encodeHeader(defaultName || 'Exported_Document.pdf'),
    },
  });
}

/** Prompts destination folder once for multi-file binary exports. */
export async function pickExportFolderRaw(): Promise<string | null> {
  return await invoke<string | null>('pdf_pick_export_folder');
}

/** Writes one binary file to a chosen export folder via raw octet-stream body. */
export async function writeBinaryToFolderRaw(
  folderPath: string,
  fileName: string,
  data: Uint8Array | number[] | string
): Promise<string> {
  const bytes = toRawUint8Array(data);
  return await invoke<string>('pdf_write_binary_to_folder', bytes, {
    headers: {
      'x-folder-path': encodeHeader(folderPath),
      'x-file-name': encodeHeader(fileName),
    },
  });
}
