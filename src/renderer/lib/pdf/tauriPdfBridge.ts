import { invoke } from '@tauri-apps/api/core';
import { SolsticeAPI } from '@shared/types/api';
import {
  exportPdfBytesRaw,
  pickExportFolderRaw,
  readPdfBytesRaw,
  savePdfBytesRaw,
  writeBinaryToFolderRaw,
} from './pdfRawIpc';
import { executePdfMerge } from './pdfMergeService';
import { executePdfSplit } from './pdfSplitService';
import { executePdfOrganize } from './pdfOrganizeService';
import { executePdfProtect, executePdfUnlock } from './pdfSecurityService';
import { executePdfWatermark, executePdfPageNumbers } from './pdfStampService';
import { executePdfConvertImages, executePdfExportImages } from './pdfConvertService';
import { executePdfCompress } from './pdfCompressService';
import { executePdfOcr } from './pdfOcrService';
import { executePdfRedact } from './pdfRedactService';

export const tauriPdfBridge: Partial<SolsticeAPI> = {
  pdfOpenFile: async (filePath?: string) => {
    const meta = await invoke<any>('pdf_prepare_working_copy', { filePath });
    if (!meta?.success || !meta.filePath) {
      return meta;
    }
    try {
      const data = await readPdfBytesRaw(meta.filePath);
      return {
        success: true,
        filePath: meta.filePath,
        fileName: meta.fileName,
        fileSize: meta.fileSize ?? data.byteLength,
        data,
      };
    } catch (err: any) {
      return {
        success: false,
        filePath: meta.filePath,
        error: err?.message || 'Failed to read PDF file',
      };
    }
  },

  pdfSaveFile: async (payload) => {
    return await savePdfBytesRaw(payload);
  },

  pdfReadFile: async (filePath: string) => {
    try {
      const data = await readPdfBytesRaw(filePath);
      return {
        success: true,
        filePath,
        data,
        fileSize: data.byteLength,
      };
    } catch (err: any) {
      return {
        success: false,
        filePath,
        error: err?.message || 'Failed to read PDF file',
      };
    }
  },

  pdfCreateWorkingCopy: async (payload) => {
    if (payload.sourcePath) {
      return await tauriPdfBridge.pdfOpenFile!(payload.sourcePath);
    }
    if (payload.data) {
      const saveRes = await savePdfBytesRaw({
        fileName: payload.fileName || 'Untitled-Note.pdf',
        data: payload.data,
      });
      if (saveRes.success && saveRes.filePath) {
        return await tauriPdfBridge.pdfOpenFile!(saveRes.filePath);
      }
    }
    return { success: false, error: 'Failed to create working copy' };
  },

  pdfRenameFile: async (payload) => {
    return await invoke('pdf_rename_file', { payload });
  },

  pdfExportFile: async (payload) => {
    return await exportPdfBytesRaw(payload.data, payload.defaultName);
  },

  pdfPrint: async () => {
    window.print();
    return { success: true };
  },

  pdfSelectFiles: async (options) => {
    return await invoke('pdf_select_files', { options });
  },

  pdfSelectImages: async () => {
    const filePaths = await invoke<string[]>('pdf_select_images');
    return { canceled: filePaths.length === 0, filePaths };
  },

  pdfSaveFilesToFolder: async (payload) => {
    try {
      const folderPath = await pickExportFolderRaw();
      if (!folderPath) return { success: false, canceled: true };
      for (const item of payload.files) {
        await writeBinaryToFolderRaw(folderPath, item.fileName, item.data);
      }
      return { success: true, folderPath };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to save files to folder' };
    }
  },

  // Offline PDF Tool Processors
  pdfMerge: executePdfMerge,
  pdfSplit: executePdfSplit,
  pdfOrganize: executePdfOrganize,
  pdfWatermark: executePdfWatermark,
  pdfPageNumbers: executePdfPageNumbers,
  pdfProtect: executePdfProtect,
  pdfUnlock: executePdfUnlock,
  pdfCompress: executePdfCompress,
  pdfOcr: executePdfOcr,
  pdfRedact: executePdfRedact,
  pdfConvertImages: executePdfConvertImages,
  pdfExportImages: executePdfExportImages,
};
