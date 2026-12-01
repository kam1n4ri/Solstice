import { invoke } from '@tauri-apps/api/core';
import {
  PhotoAutoSavePayload,
  PhotoExportPayload,
  PhotoExportResult,
  PhotoOpenResult,
  PhotoPickImageResult,
  PhotoSaveResult,
} from '@shared/types/photo';

export const tauriPhotoBridge = {
  photoOpenFile: async (filePath?: string): Promise<PhotoOpenResult> => {
    try {
      return await invoke<PhotoOpenResult>('photo_open_file', {
        filePath: filePath || null,
      });
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  },

  photoPickImageLayer: async (): Promise<PhotoPickImageResult> => {
    try {
      return await invoke<PhotoPickImageResult>('photo_pick_image_layer');
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  },

  photoAutoSave: async (payload: PhotoAutoSavePayload): Promise<PhotoSaveResult> => {
    try {
      return await invoke<PhotoSaveResult>('photo_auto_save', {
        projectJson: payload.projectJson,
        title: payload.title,
        currentPath: payload.currentPath || null,
        sourcePath: payload.sourcePath || null,
      });
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  },

  photoExportFile: async (payload: PhotoExportPayload): Promise<PhotoExportResult> => {
    try {
      return await invoke<PhotoExportResult>('photo_export_file', {
        title: payload.title,
        format: payload.format,
        dataBase64: payload.dataBase64,
      });
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
};
