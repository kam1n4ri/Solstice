import { PDFDocument } from 'pdf-lib';
import { PdfMergeInputFile, PdfMergePayload, PdfMergeResult } from '@shared/types';
import { loadPdfDocumentSafe, readPdfBytesRaw, savePdfBytesRaw, toRawUint8Array } from './pdfRawIpc';

export async function executePdfMerge(payload: PdfMergePayload): Promise<PdfMergeResult> {
  try {
    const inputs: PdfMergeInputFile[] = payload.files?.length
      ? payload.files
      : (payload.filePaths || []).map((filePath) => ({ filePath }));

    if (inputs.length < 2) {
      return { success: false, error: 'At least 2 PDF files are required to merge.' };
    }

    const mergedDoc = await PDFDocument.create();

    for (const item of inputs) {
      let fileBytes: Uint8Array;
      if (item.fileData) {
        fileBytes = toRawUint8Array(item.fileData);
      } else if (item.filePath) {
        fileBytes = await readPdfBytesRaw(item.filePath);
      } else {
        return { success: false, error: `Missing file data for ${item.fileName || 'PDF'}` };
      }

      const srcDoc = await loadPdfDocumentSafe(fileBytes);
      const copiedPages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      copiedPages.forEach((page) => mergedDoc.addPage(page));
      await new Promise((r) => setTimeout(r, 0));
    }

    const mergedBytes = await mergedDoc.save();
    const defaultName = payload.defaultName || `Merged_Document_${Date.now()}.pdf`;

    const saveRes = await savePdfBytesRaw({
      fileName: defaultName,
      data: mergedBytes,
    });

    if (!saveRes.success) {
      return { success: false, error: saveRes.error || 'Failed to save merged PDF.' };
    }

    return {
      success: true,
      filePath: saveRes.filePath,
      fileName: saveRes.fileName || defaultName,
      pageCount: mergedDoc.getPageCount(),
      data: mergedBytes,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to merge PDF files.' };
  }
}
