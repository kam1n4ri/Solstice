import { invoke } from '@tauri-apps/api/core';
import { PdfRedactPayload, PdfRedactResult } from '@shared/types';
import { encodeHeader, toRawUint8Array } from './pdfRawIpc';

export async function executePdfRedact(payload: PdfRedactPayload): Promise<PdfRedactResult> {
  try {
    if (!payload.filePath && !payload.fileData) {
      return { success: false, error: 'No source PDF document provided.' };
    }
    if (!payload.boxes?.length) {
      return { success: false, error: 'Mark at least one area to redact.' };
    }

    const pdfBytes = payload.fileData ? toRawUint8Array(payload.fileData) : new Uint8Array(0);
    const jsonBytes = new TextEncoder().encode(JSON.stringify(payload.boxes));
    const packed = new Uint8Array(4 + jsonBytes.byteLength + pdfBytes.byteLength);
    new DataView(packed.buffer).setUint32(0, jsonBytes.byteLength, false);
    packed.set(jsonBytes, 4);
    packed.set(pdfBytes, 4 + jsonBytes.byteLength);
    const defaultName = payload.defaultName || `Redacted_${Date.now()}.pdf`;

    return await invoke<PdfRedactResult>('pdf_apply_redactions', packed.buffer, {
      headers: {
        ...(!payload.fileData && payload.filePath
          ? { 'x-file-path': encodeHeader(payload.filePath) }
          : {}),
        'x-default-name': encodeHeader(defaultName),
      },
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to redact PDF.' };
  }
}
