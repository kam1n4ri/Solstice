import { invoke } from '@tauri-apps/api/core';
import { PdfOcrPayload, PdfOcrResult } from '@shared/types';
import { encodeHeader, toRawUint8Array } from './pdfRawIpc';

export interface OcrLanguageOption {
  code: string;
  label: string;
}

export const OCR_LANGUAGE_CATALOG: OcrLanguageOption[] = [
  { code: 'eng', label: 'English' },
  { code: 'spa', label: 'Spanish' },
  { code: 'fra', label: 'French' },
  { code: 'deu', label: 'German' },
  { code: 'ita', label: 'Italian' },
  { code: 'por', label: 'Portuguese' },
  { code: 'hin', label: 'Hindi' },
  { code: 'ara', label: 'Arabic' },
  { code: 'rus', label: 'Russian' },
  { code: 'jpn', label: 'Japanese' },
  { code: 'kor', label: 'Korean' },
  { code: 'chi_sim', label: 'Chinese (Simplified)' },
];

export async function executePdfOcr(payload: PdfOcrPayload): Promise<PdfOcrResult> {
  try {
    if (!payload.filePath && !payload.fileData) {
      return { success: false, error: 'No source PDF document provided.' };
    }

    const body = payload.fileData ? toRawUint8Array(payload.fileData) : new Uint8Array(0);
    const defaultName = payload.defaultName || `Searchable_${Date.now()}.pdf`;

    return await invoke<PdfOcrResult>('pdf_ocr_run', body, {
      headers: {
        ...(!payload.fileData && payload.filePath
          ? { 'x-file-path': encodeHeader(payload.filePath) }
          : {}),
        'x-lang': encodeHeader(payload.lang || 'eng'),
        'x-dpi': String(payload.dpi || 200),
        'x-skip-text-pages': String(Boolean(payload.skipTextPages)),
        'x-default-name': encodeHeader(defaultName),
      },
    });
  } catch (err: any) {
    return { success: false, error: err?.message || 'OCR recognition failed.' };
  }
}

export async function listInstalledOcrLanguages(): Promise<string[]> {
  try {
    return await invoke<string[]>('pdf_ocr_list_languages');
  } catch {
    return ['eng'];
  }
}

export async function downloadOcrLanguageModel(code: string): Promise<string[]> {
  const url = `https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main/${code}.traineddata`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not download language model (${res.status}). Check your internet connection.`);
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  return await invoke<string[]>('pdf_ocr_save_language', bytes, {
    headers: { 'x-lang-code': encodeHeader(code) },
  });
}

export async function openOcrTextInDocs(title: string, text: string): Promise<void> {
  const docPath = await invoke<string>('pdf_ocr_create_doc', { title, text });
  if (window.solsticeAPI?.openToolWindow) {
    await window.solsticeAPI.openToolWindow('docs', docPath);
  }
}
