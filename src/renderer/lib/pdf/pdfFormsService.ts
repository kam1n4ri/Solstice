import { invoke } from '@tauri-apps/api/core';
import { PDFDocument } from 'pdf-lib';
import { PdfFormFieldInfo, PdfFormFieldUpdate, PdfFormSaveResult } from '@shared/types';
import { encodeHeader, readPdfBytesRaw, toRawUint8Array } from './pdfRawIpc';

export async function inspectPdfFormFields(pdfBytes: Uint8Array): Promise<PdfFormFieldInfo[]> {
  try {
    return await invoke<PdfFormFieldInfo[]>('pdf_inspect_forms', pdfBytes);
  } catch {
    return [];
  }
}

/** Applies form field edits (supporting ComboBox/ListBox via pdf-lib and Text/Check/Radio/Flatten via PDFium). */
export async function applyPdfFormUpdates(params: {
  filePath?: string | null;
  sourceBytes: Uint8Array;
  updates: PdfFormFieldUpdate[];
  flatten: boolean;
  defaultName?: string;
}): Promise<PdfFormSaveResult & { data?: Uint8Array }> {
  try {
    let workingBytes = toRawUint8Array(params.sourceBytes);

    // Handle dropdown / listbox selections via pdf-lib before handing off to PDFium
    const choiceUpdates = params.updates.filter(
      (u) => u.fieldType === 'combo' || u.fieldType === 'list'
    );
    if (choiceUpdates.length > 0) {
      const doc = await PDFDocument.load(workingBytes, { ignoreEncryption: true });
      const form = doc.getForm();
      for (const item of choiceUpdates) {
        try {
          if (item.fieldType === 'combo') {
            form.getDropdown(item.name).select(item.value);
          } else {
            form.getOptionList(item.name).select(item.value);
          }
        } catch {
          // Skip read-only or incompatible choice widgets gracefully
        }
      }
      workingBytes = await doc.save();
    }

    const res = await invoke<PdfFormSaveResult>('pdf_apply_forms', workingBytes, {
      headers: {
        ...(params.filePath ? { 'x-file-path': encodeHeader(params.filePath) } : {}),
        ...(params.defaultName ? { 'x-default-name': encodeHeader(params.defaultName) } : {}),
        'x-flatten': String(params.flatten),
        'x-updates': encodeHeader(JSON.stringify(params.updates)),
      },
    });

    if (res.success && res.filePath) {
      const savedBytes = await readPdfBytesRaw(res.filePath).catch(() => undefined);
      return { ...res, data: savedBytes };
    }
    return res;
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to save form fields.' };
  }
}

export async function flattenPdfBytesNative(pdfBytes: Uint8Array): Promise<Uint8Array> {
  const buf = await invoke<ArrayBuffer>('pdf_flatten_document', pdfBytes);
  return new Uint8Array(buf);
}
