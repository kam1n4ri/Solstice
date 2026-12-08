import { PDFDocument } from 'pdf-lib';
import {
  PdfConvertImageInput,
  PdfConvertImagesPayload,
  PdfConvertImagesResult,
  PdfExportImagesPayload,
  PdfExportImagesResult,
} from '@shared/types';
import { invoke } from '@tauri-apps/api/core';
import { embedRasterImage } from './pdfImageUtils';
import {
  pickExportFolderRaw,
  readPdfBytesRaw,
  savePdfBytesRaw,
  toRawUint8Array,
  writeBinaryToFolderRaw,
} from './pdfRawIpc';

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function executePdfConvertImages(
  payload: PdfConvertImagesPayload
): Promise<PdfConvertImagesResult> {
  try {
    const inputs: PdfConvertImageInput[] = payload.images?.length
      ? payload.images
      : (payload.imagePaths || []).map((filePath) => ({
          filePath,
          fileName: filePath.split(/[/\\]/).pop() || 'image.png',
        }));

    if (inputs.length === 0) {
      return { success: false, error: 'No image files provided for PDF conversion.' };
    }

    const defaultName = payload.defaultName || `Converted_Images_${Date.now()}.pdf`;
    const canRunNatively = inputs.every((item) => Boolean(item.filePath) && !item.fileData);

    // Fast path: process 100% natively in Rust (zero JS memory / zero IPC byte copy)
    if (canRunNatively) {
      const nativeRes = await invoke<PdfConvertImagesResult>('pdf_convert_images_native', {
        payload: {
          images: inputs.map((item) => ({ filePath: item.filePath! })),
          fitToPage: payload.fitToPage || 'a4-contain',
          orientation: payload.orientation || 'auto',
          margin: payload.margin ?? 18,
          defaultName,
        },
      }).catch(() => null);

      if (nativeRes) {
        return nativeRes;
      }
    }

    // Fallback for in-memory browser drops without filesystem paths
    const doc = await PDFDocument.create();
    const margin = Math.max(0, payload.margin ?? 18);
    const fitMode = payload.fitToPage || 'a4-contain';

    for (const item of inputs) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      let rawBytes: Uint8Array;
      if (item.fileData) {
        rawBytes = toRawUint8Array(item.fileData);
      } else if (item.filePath) {
        rawBytes = await readPdfBytesRaw(item.filePath);
      } else {
        return { success: false, error: `Missing image data for ${item.fileName}` };
      }

      const embeddedImage = await embedRasterImage(doc, rawBytes, item.fileName || item.filePath);
      const imgWidth = embeddedImage.width;
      const imgHeight = embeddedImage.height;

      let pageWidth = A4_WIDTH;
      let pageHeight = A4_HEIGHT;

      if (fitMode === 'original') {
        pageWidth = imgWidth + margin * 2;
        pageHeight = imgHeight + margin * 2;
      } else {
        let isLandscape = false;
        if (payload.orientation === 'landscape') {
          isLandscape = true;
        } else if (payload.orientation === 'auto') {
          isLandscape = imgWidth > imgHeight;
        }
        if (isLandscape) {
          pageWidth = A4_HEIGHT;
          pageHeight = A4_WIDTH;
        }
      }

      const page = doc.addPage([pageWidth, pageHeight]);
      const availableW = Math.max(10, pageWidth - margin * 2);
      const availableH = Math.max(10, pageHeight - margin * 2);

      let drawW = imgWidth;
      let drawH = imgHeight;

      if (fitMode === 'a4-contain') {
        const scale = Math.min(availableW / imgWidth, availableH / imgHeight, 1.0);
        drawW = imgWidth * scale;
        drawH = imgHeight * scale;
      } else if (fitMode === 'a4-cover') {
        const scale = Math.max(availableW / imgWidth, availableH / imgHeight);
        drawW = imgWidth * scale;
        drawH = imgHeight * scale;
      }

      page.drawImage(embeddedImage, {
        x: (pageWidth - drawW) / 2,
        y: (pageHeight - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }

    const pdfBytes = await doc.save();
    const saveRes = await savePdfBytesRaw({ fileName: defaultName, data: pdfBytes });
    if (!saveRes.success) {
      return { success: false, error: saveRes.error || 'Failed to save converted PDF.' };
    }

    return {
      success: true,
      filePath: saveRes.filePath,
      fileName: saveRes.fileName || defaultName,
      pageCount: doc.getPageCount(),
      fileSize: pdfBytes.byteLength,
      data: pdfBytes,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to convert images to PDF.' };
  }
}

export async function executePdfExportImages(
  payload: PdfExportImagesPayload
): Promise<PdfExportImagesResult> {
  try {
    if (!payload.images || payload.images.length === 0) {
      return { success: false, error: 'No rendered images provided to export.' };
    }

    const folderPath = await pickExportFolderRaw();
    if (!folderPath) {
      return { success: false, canceled: true };
    }

    const rawBase = (payload.baseName || 'Document')
      .replace(/\.pdf$/i, '')
      .replace(/[/\\?%*:|"<>]/g, '-')
      .trim() || 'Document';

    const exportedFiles: string[] = [];
    for (const img of payload.images) {
      const ext = img.dataUrl.startsWith('data:image/jpeg') ? 'jpg' : 'png';
      const fileName = `${rawBase}_page_${img.pageNumber}.${ext}`;
      const bytes = dataUrlToBytes(img.dataUrl);
      const writtenPath = await writeBinaryToFolderRaw(folderPath, fileName, bytes);
      exportedFiles.push(writtenPath);
    }

    return {
      success: true,
      outputDir: folderPath,
      exportedFiles,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to export images to folder.' };
  }
}
