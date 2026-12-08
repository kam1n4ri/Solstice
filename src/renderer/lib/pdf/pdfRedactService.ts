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

    const body = payload.fileData ? toRawUint8Array(payload.fileData) : new Uint8Array(0);
    const defaultName = payload.defaultName || `Redacted_${Date.now()}.pdf`;

    return await invoke<PdfRedactResult>('pdf_apply_redactions', body, {
      headers: {
        ...(!payload.fileData && payload.filePath
          ? { 'x-file-path': encodeHeader(payload.filePath) }
          : {}),
        'x-boxes': encodeHeader(JSON.stringify(payload.boxes)),
        'x-default-name': encodeHeader(defaultName),
      },
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to redact PDF.' };
  }
}
