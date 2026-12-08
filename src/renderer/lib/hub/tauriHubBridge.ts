import { invoke } from '@tauri-apps/api/core';
import { FilePreviewResult, SolsticeAPI } from '@shared/types/api';

export const tauriHubBridge: Partial<SolsticeAPI> = {
  getFilePreview: async (filePath: string): Promise<FilePreviewResult> => {
    try {
      return await invoke<FilePreviewResult>('get_file_preview', { filePath });
    } catch (err) {
      return {
        success: false,
        kind: 'unknown',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },

  getStorageInfo: async () => {
    try {
      return await invoke<{
        rootPath: string;
        totalBytes: number;
        fileCount: number;
        categories?: Array<{ id: string; label: string; bytes: number; fileCount: number }>;
      }>('get_solstice_storage_info');
    } catch {
      return { rootPath: '', totalBytes: 0, fileCount: 0, categories: [] };
    }
  },

  openSolsticeFolder: async (): Promise<boolean> => {
    try {
      await invoke('open_solstice_folder');
      return true;
    } catch {
      return false;
    }
  },
};
