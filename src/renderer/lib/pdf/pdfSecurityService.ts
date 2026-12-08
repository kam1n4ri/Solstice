import { invoke } from '@tauri-apps/api/core';
import {
  PdfProtectPayload,
  PdfProtectResult,
  PdfUnlockPayload,
  PdfUnlockResult,
} from '@shared/types';
import { encodeHeader, readPdfBytesRaw, toRawUint8Array } from './pdfRawIpc';

function resolvePayloadBody(filePath?: string, fileData?: Uint8Array | number[]): {
  body: Uint8Array;
  headers: Record<string, string>;
} {
  if (fileData) {
    return {
      body: toRawUint8Array(fileData),
      headers: {},
    };
  }
  return {
    body: new Uint8Array(0),
    headers: filePath ? { 'x-file-path': encodeHeader(filePath) } : {},
  };
}

export async function executePdfProtect(payload: PdfProtectPayload): Promise<PdfProtectResult> {
  try {
    if (!payload.password || payload.password.trim().length === 0) {
      return { success: false, error: 'A password is required to encrypt the document.' };
    }
    if (!payload.filePath && !payload.fileData) {
      return { success: false, error: 'No source PDF document provided.' };
    }

    const { body, headers } = resolvePayloadBody(payload.filePath, payload.fileData);
    const defaultName = payload.defaultName || `Protected_${Date.now()}.pdf`;

    return await invoke<PdfProtectResult>('pdf_qpdf_protect', body, {
      headers: {
        ...headers,
        'x-password': encodeHeader(payload.password),
        ...(payload.ownerPassword
          ? { 'x-owner-password': encodeHeader(payload.ownerPassword) }
          : {}),
        'x-allow-print': String(payload.allowPrint !== false),
        'x-allow-copy': String(payload.allowCopy !== false),
        'x-default-name': encodeHeader(defaultName),
      },
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to encrypt document.' };
  }
}

export async function executePdfUnlock(payload: PdfUnlockPayload): Promise<PdfUnlockResult> {
  try {
    if (!payload.filePath && !payload.fileData) {
      return { success: false, error: 'No source PDF document provided.' };
    }

    const { body, headers } = resolvePayloadBody(payload.filePath, payload.fileData);
    const defaultName = payload.defaultName || `Unlocked_${Date.now()}.pdf`;

    const res = await invoke<PdfUnlockResult>('pdf_qpdf_unlock', body, {
      headers: {
        ...headers,
        'x-password': encodeHeader(payload.password || ''),
        'x-default-name': encodeHeader(defaultName),
      },
    });

    if (res.success && res.filePath) {
      const cleanBytes = await readPdfBytesRaw(res.filePath).catch(() => undefined);
      return { ...res, data: cleanBytes };
    }
    return res;
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to unlock document.' };
  }
}
