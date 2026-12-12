import { PDFDocument } from 'pdf-lib';
import { PdfSplitPayload, PdfSplitResult } from '@shared/types';
import { loadPdfDocumentSafe, readPdfBytesRaw, savePdfBytesRaw, toRawUint8Array } from './pdfRawIpc';

type SplitOutputItem = NonNullable<PdfSplitResult['outputFiles']>[number];

export async function executePdfSplit(payload: PdfSplitPayload): Promise<PdfSplitResult> {
  try {
    let srcBytes: Uint8Array;
    let baseName = payload.baseName || 'Document';

    if (payload.fileData) {
      srcBytes = toRawUint8Array(payload.fileData);
    } else if (payload.filePath) {
      srcBytes = await readPdfBytesRaw(payload.filePath);
      const clean = payload.filePath.split(/[/\\]/).pop()?.replace(/\.pdf$/i, '');
      if (clean) baseName = clean;
    } else {
      return { success: false, error: 'No source PDF provided.' };
    }

    const srcDoc = await loadPdfDocumentSafe(srcBytes);
    const totalPages = srcDoc.getPageCount();
    const outputPaths: string[] = [];
    const outputFiles: SplitOutputItem[] = [];

    const savePart = async (fileName: string, bytes: Uint8Array, pageCount: number) => {
      const saveRes = await savePdfBytesRaw({ fileName, data: bytes });
      if (!saveRes.success || !saveRes.filePath) {
        throw new Error(saveRes.error || `Failed to save ${fileName}.`);
      }
      outputPaths.push(saveRes.filePath);
      outputFiles.push({
        filePath: saveRes.filePath,
        fileName: saveRes.fileName || fileName,
        pageCount,
        data: bytes,
        fileSize: bytes.byteLength,
      });
    };

    if (payload.mode === 'extract-all') {
      for (let i = 0; i < totalPages; i++) {
        const singleDoc = await PDFDocument.create();
        const [copied] = await singleDoc.copyPages(srcDoc, [i]);
        singleDoc.addPage(copied);
        const bytes = await singleDoc.save();
        await savePart(`${baseName}_page_${i + 1}.pdf`, bytes, 1);
        await new Promise((r) => setTimeout(r, 0));
      }
    } else {
      const rangeTokens = (payload.ranges || '1')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      let partIndex = 1;

      for (const token of rangeTokens) {
        const pageIndices: number[] = [];
        if (token.includes('-')) {
          const [startStr, endStr] = token.split('-');
          const rawStart = parseInt(startStr, 10);
          const rawEnd = parseInt(endStr, 10);
          if (!isNaN(rawStart) && !isNaN(rawEnd)) {
            const start = Math.max(1, Math.min(rawStart, rawEnd));
            const end = Math.min(totalPages, Math.max(rawStart, rawEnd));
            for (let p = start; p <= end; p++) pageIndices.push(p - 1);
          }
        } else {
          const p = parseInt(token, 10);
          if (!isNaN(p) && p >= 1 && p <= totalPages) pageIndices.push(p - 1);
        }

        if (pageIndices.length > 0) {
          const subDoc = await PDFDocument.create();
          const copiedPages = await subDoc.copyPages(srcDoc, pageIndices);
          copiedPages.forEach((p) => subDoc.addPage(p));
          const bytes = await subDoc.save();
          const safeToken = token.replace(/[^0-9-]/g, '_');
          await savePart(
            `${baseName}_part_${partIndex}_(pages_${safeToken}).pdf`,
            bytes,
            copiedPages.length
          );
          partIndex++;
          await new Promise((r) => setTimeout(r, 0));
        }
      }
    }

    if (outputFiles.length === 0) {
      return { success: false, error: 'No valid page ranges matched the source PDF.' };
    }

    return {
      success: true,
      outputPaths,
      outputFiles,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to split PDF document.' };
  }
}
