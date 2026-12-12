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

function packJsonAndBytes(payload: unknown, bytes: Uint8Array): ArrayBuffer {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const packed = new Uint8Array(4 + jsonBytes.byteLength + bytes.byteLength);
  new DataView(packed.buffer).setUint32(0, jsonBytes.byteLength, false);
  packed.set(jsonBytes, 4);
  packed.set(bytes, 4 + jsonBytes.byteLength);
  return packed.buffer;
}

/** Applies form field edits (refreshing /AP appearances via pdf-lib before PDFium save/flatten). */
export async function applyPdfFormUpdates(params: {
  filePath?: string | null;
  sourceBytes: Uint8Array;
  updates: PdfFormFieldUpdate[];
  flatten: boolean;
  defaultName?: string;
}): Promise<PdfFormSaveResult & { data?: Uint8Array }> {
  try {
    let workingBytes = toRawUint8Array(params.sourceBytes);

    // Sync field values + regenerate /AP appearance streams via pdf-lib so flattened & saved fields render crisply
    if (params.updates.length > 0) {
      try {
        const doc = await PDFDocument.load(workingBytes, { ignoreEncryption: true });
        const form = doc.getForm();
        for (const item of params.updates) {
          try {
            if (item.fieldType === 'text') {
              form.getTextField(item.name).setText(item.value);
            } else if (item.fieldType === 'checkbox') {
              const cb = form.getCheckBox(item.name);
              if (item.checked) cb.check();
              else cb.uncheck();
            } else if (item.fieldType === 'combo') {
              form.getDropdown(item.name).select(item.value);
            } else if (item.fieldType === 'list') {
              form.getOptionList(item.name).select(item.value);
            }
          } catch {
            // Skip read-only or non-standard widgets gracefully; PDFium handles them next
          }
        }
        try {
          form.updateFieldAppearances();
        } catch {
          // Non-fatal if an embedded font cannot update appearances
        }
        workingBytes = await doc.save();
      } catch {
        // Fall through cleanly to native PDFium if pdf-lib cannot parse a quirky PDF
      }
    }

    const res = await invoke<PdfFormSaveResult>(
      'pdf_apply_forms',
      packJsonAndBytes(params.updates, workingBytes),
      {
        headers: {
          ...(params.filePath ? { 'x-file-path': encodeHeader(params.filePath) } : {}),
          ...(params.defaultName ? { 'x-default-name': encodeHeader(params.defaultName) } : {}),
          'x-flatten': String(params.flatten),
        },
      }
    );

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
