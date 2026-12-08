import { PDFDocument, degrees } from 'pdf-lib';
import { PdfOrganizePayload, PdfOrganizeResult } from '@shared/types';
import { loadPdfDocumentSafe, readPdfBytesRaw, savePdfBytesRaw, toRawUint8Array } from './pdfRawIpc';

export async function executePdfOrganize(payload: PdfOrganizePayload): Promise<PdfOrganizeResult> {
  try {
    const loadedDocs: PDFDocument[] = [];

    if (payload.files && payload.files.length > 0) {
      for (const f of payload.files) {
        let b: Uint8Array | null = null;
        if (f.fileData) {
          b = toRawUint8Array(f.fileData);
        } else if (f.filePath) {
          b = await readPdfBytesRaw(f.filePath);
        }
        if (b) loadedDocs.push(await loadPdfDocumentSafe(b));
      }
    } else {
      let b: Uint8Array | null = null;
      if (payload.fileData) {
        b = toRawUint8Array(payload.fileData);
      } else if (payload.filePath) {
        b = await readPdfBytesRaw(payload.filePath);
      }
      if (b) loadedDocs.push(await loadPdfDocumentSafe(b));
    }

    if (loadedDocs.length === 0 || !payload.pageActions?.length) {
      return { success: false, error: 'Document must contain at least 1 valid page.' };
    }

    const newDoc = await PDFDocument.create();
    for (const action of payload.pageActions) {
      const srcDoc = loadedDocs[action.fileIndex ?? 0] || loadedDocs[0];
      const [copied] = await newDoc.copyPages(srcDoc, [action.originalPageIndex]);
      if (action.rotationDelta) {
        const angle = (copied.getRotation().angle + action.rotationDelta) % 360;
        copied.setRotation(degrees(angle));
      }
      newDoc.addPage(copied);
    }

    const organizedBytes = await newDoc.save();
    const defaultName = payload.defaultName || `Organized_${Date.now()}.pdf`;
    const targetPath = !payload.saveAsCopy ? payload.filePath : undefined;

    const saveRes = await savePdfBytesRaw({
      filePath: targetPath,
      fileName: defaultName,
      title: defaultName.replace(/\.pdf$/i, ''),
      data: organizedBytes,
    });

    if (!saveRes.success) {
      return { success: false, error: saveRes.error || 'Failed to save organized PDF.' };
    }

    return {
      success: true,
      filePath: saveRes.filePath,
      fileName: saveRes.fileName || defaultName,
      pageCount: newDoc.getPageCount(),
      data: organizedBytes,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to organize pages.' };
  }
}
