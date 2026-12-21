import { invoke } from '@tauri-apps/api/core';
import { SolsticeAPI } from '@shared/types/api';
import {
  PhotoAssetInfo,
  PhotoExportFormat,
  PhotoOpenResult,
  PhotoRecentItem,
  PhotoSaveResult,
} from '@shared/types/photo';

export const tauriPhotoBridge: Pick<
  SolsticeAPI,
  | 'photoPickImageFiles'
  | 'photoOpenFile'
  | 'photoImportLayerImage'
  | 'photoReadAssetRaw'
  | 'photoSaveAssetRaw'
  | 'photoSaveRgbaAssetRaw'
  | 'photoCreateProject'
  | 'photoSaveProject'
  | 'photoListRecent'
  | 'photoRenameProject'
  | 'photoExportAsset'
  | 'photoExportRgbaRaw'
> = {
  photoPickImageFiles: async (multiple = false): Promise<string[]> => {
    try {
      return await invoke<string[]>('photo_pick_image_files', { multiple });
    } catch {
      return [];
    }
  },

  photoOpenFile: async (filePath?: string): Promise<PhotoOpenResult> => {
    try {
      return await invoke<PhotoOpenResult>('photo_open_file', { filePath });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoImportLayerImage: async (filePath?: string): Promise<PhotoAssetInfo | null> => {
    try {
      return await invoke<PhotoAssetInfo | null>('photo_import_layer_image', { filePath });
    } catch {
      return null;
    }
  },

  photoReadAssetRaw: async (assetId: string): Promise<Uint8Array> => {
    const buf = await invoke<ArrayBuffer>('photo_read_asset_raw', { assetId });
    return new Uint8Array(buf);
  },

  photoSaveAssetRaw: async (assetId: string, bytes: Uint8Array): Promise<string | null> => {
    try {
      return await invoke<string>('photo_save_asset_raw', bytes, {
        headers: { 'x-photo-asset-id': assetId },
      });
    } catch (err) {
      console.error('photo_save_asset_raw failed:', err);
      return null;
    }
  },

  photoSaveRgbaAssetRaw: async (
    assetId: string,
    rgba: Uint8Array,
    width: number,
    height: number
  ): Promise<string | null> => {
    try {
      return await invoke<string>('photo_save_rgba_asset_raw', rgba, {
        headers: {
          'x-photo-asset-id': assetId,
          'x-photo-width': String(width),
          'x-photo-height': String(height),
        },
      });
    } catch (err) {
      console.error('photo_save_rgba_asset_raw failed:', err);
      return null;
    }
  },

  photoCreateProject: async (title: string, projectJson: string): Promise<PhotoSaveResult> => {
    try {
      return await invoke<PhotoSaveResult>('photo_create_project', { title, projectJson });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoSaveProject: async (
    filePath: string,
    projectJson: string,
    previewBase64?: string
  ): Promise<PhotoSaveResult> => {
    try {
      return await invoke<PhotoSaveResult>('photo_save_project', {
        filePath,
        projectJson,
        previewBase64,
      });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoListRecent: async (): Promise<PhotoRecentItem[]> => {
    try {
      return await invoke<PhotoRecentItem[]>('photo_list_recent');
    } catch {
      return [];
    }
  },

  photoRenameProject: async (oldPath: string, newTitle: string): Promise<PhotoSaveResult> => {
    try {
      return await invoke<PhotoSaveResult>('photo_rename_project', { oldPath, newTitle });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoExportAsset: async (payload: {
    assetId: string;
    format: PhotoExportFormat;
    quality: number;
    defaultName: string;
  }): Promise<PhotoSaveResult> => {
    try {
      return await invoke<PhotoSaveResult>('photo_export_asset', {
        assetId: payload.assetId,
        format: payload.format,
        quality: Math.round(payload.quality),
        defaultName: payload.defaultName || 'export',
      });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoExportRgbaRaw: async (payload: {
    rgba: Uint8Array;
    width: number;
    height: number;
    format: PhotoExportFormat;
    quality: number;
    defaultName: string;
  }): Promise<PhotoSaveResult> => {
    try {
      return await invoke<PhotoSaveResult>('photo_export_rgba_raw', payload.rgba, {
        headers: {
          'x-photo-width': String(payload.width),
          'x-photo-height': String(payload.height),
          'x-photo-format': payload.format,
          'x-photo-quality': String(Math.round(payload.quality)),
          'x-photo-name': encodeURIComponent(payload.defaultName || 'export'),
        },
      });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },
};
