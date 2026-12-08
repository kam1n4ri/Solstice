import { invoke } from '@tauri-apps/api/core';
import { PdfCompressPayload, PdfCompressResult } from '@shared/types';
import { encodeHeader, toRawUint8Array } from './pdfRawIpc';

export async function executePdfCompress(payload: PdfCompressPayload): Promise<PdfCompressResult> {
  try {
    if (!payload.filePath && !payload.fileData) {
      return { success: false, error: 'No source PDF document provided.' };
    }

    const body = payload.fileData ? toRawUint8Array(payload.fileData) : new Uint8Array(0);
    const defaultName = payload.defaultName || `Compressed_${Date.now()}.pdf`;

    return await invoke<PdfCompressResult>('pdf_qpdf_compress', body, {
      headers: {
        ...(!payload.fileData && payload.filePath
          ? { 'x-file-path': encodeHeader(payload.filePath) }
          : {}),
        'x-preset': encodeHeader(payload.preset || 'balanced'),
        'x-default-name': encodeHeader(defaultName),
      },
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to compress PDF.' };
  }
}
