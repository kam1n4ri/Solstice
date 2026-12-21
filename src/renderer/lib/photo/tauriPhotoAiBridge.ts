import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { SolsticeAPI } from '@shared/types/api';
import {
  PhotoAiActionResult,
  PhotoAiAssetResult,
  PhotoAiCapabilities,
  PhotoAiJobProgressEvent,
  PhotoAiModelProgressEvent,
  PhotoAiRembgModelId,
  PhotoAiRembgOutputMode,
  PhotoAiUpscaleEngine,
  PhotoAiUpscaleScale,
} from '@shared/types/photoAi';

export const tauriPhotoAiBridge: Pick<
  SolsticeAPI,
  | 'photoAiGetCapabilities'
  | 'photoAiDownloadModel'
  | 'photoAiCancelDownload'
  | 'photoAiCancelJob'
  | 'photoAiDiscardAsset'
  | 'photoAiDeleteModel'
  | 'photoAiOnModelProgress'
  | 'photoAiOnJobProgress'
  | 'photoAiUpscaleAsset'
  | 'photoAiUpscaleRgbaRaw'
  | 'photoAiRemoveBgAsset'
  | 'photoAiRemoveBgRgbaRaw'
> = {
  photoAiGetCapabilities: async (): Promise<PhotoAiCapabilities> => {
    try {
      return await invoke<PhotoAiCapabilities>('photo_ai_get_capabilities');
    } catch {
      return { waifu2xReady: false, realesrganReady: false, onnxReady: false, models: [] };
    }
  },

  photoAiDownloadModel: async (modelId: string): Promise<PhotoAiActionResult> => {
    try {
      return await invoke<PhotoAiActionResult>('photo_ai_download_model', { modelId });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoAiCancelDownload: async (modelId: string): Promise<void> => {
    try {
      await invoke('photo_ai_cancel_download', { modelId });
    } catch {
      // ignore cancel errors
    }
  },

  photoAiCancelJob: async (): Promise<void> => {
    try {
      await invoke('photo_ai_cancel_job');
    } catch {
      // ignore
    }
  },

  photoAiDiscardAsset: async (assetId: string): Promise<void> => {
    try {
      await invoke('photo_ai_discard_asset', { assetId });
    } catch {
      // ignore
    }
  },

  photoAiDeleteModel: async (modelId: string): Promise<PhotoAiActionResult> => {
    try {
      return await invoke<PhotoAiActionResult>('photo_ai_delete_model', { modelId });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoAiOnModelProgress: (callback: (event: PhotoAiModelProgressEvent) => void): (() => void) => {
    let active = true;
    let unlistenFn: (() => void) | null = null;
    listen<PhotoAiModelProgressEvent>('photo-ai-model-progress', (ev) => {
      if (active) callback(ev.payload);
    })
      .then((unlisten) => {
        if (active) unlistenFn = unlisten;
        else unlisten();
      })
      .catch(() => {});
    return () => {
      active = false;
      if (unlistenFn) {
        unlistenFn();
        unlistenFn = null;
      }
    };
  },

  photoAiOnJobProgress: (callback: (event: PhotoAiJobProgressEvent) => void): (() => void) => {
    let active = true;
    let unlistenFn: (() => void) | null = null;
    listen<PhotoAiJobProgressEvent>('photo-ai-job-progress', (ev) => {
      if (active) callback(ev.payload);
    })
      .then((unlisten) => {
        if (active) unlistenFn = unlisten;
        else unlisten();
      })
      .catch(() => {});
    return () => {
      active = false;
      if (unlistenFn) {
        unlistenFn();
        unlistenFn = null;
      }
    };
  },

  photoAiUpscaleAsset: async (payload: {
    assetId: string;
    engine: PhotoAiUpscaleEngine;
    scale: PhotoAiUpscaleScale;
    denoise?: number;
  }): Promise<PhotoAiAssetResult> => {
    try {
      return await invoke<PhotoAiAssetResult>('photo_ai_upscale_asset', payload);
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoAiUpscaleRgbaRaw: async (payload: {
    rgba: Uint8Array;
    width: number;
    height: number;
    engine: PhotoAiUpscaleEngine;
    scale: PhotoAiUpscaleScale;
    denoise?: number;
  }): Promise<PhotoAiAssetResult> => {
    try {
      return await invoke<PhotoAiAssetResult>('photo_ai_upscale_rgba_raw', payload.rgba, {
        headers: {
          'x-photo-width': String(payload.width),
          'x-photo-height': String(payload.height),
          'x-ai-engine': payload.engine,
          'x-ai-scale': String(payload.scale),
          'x-ai-denoise': String(payload.denoise ?? 1),
        },
      });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoAiRemoveBgAsset: async (payload: {
    assetId: string;
    modelId: PhotoAiRembgModelId;
    outputMode: PhotoAiRembgOutputMode;
  }): Promise<PhotoAiAssetResult> => {
    try {
      return await invoke<PhotoAiAssetResult>('photo_ai_remove_bg_asset', payload);
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },

  photoAiRemoveBgRgbaRaw: async (payload: {
    rgba: Uint8Array;
    width: number;
    height: number;
    modelId: PhotoAiRembgModelId;
    outputMode: PhotoAiRembgOutputMode;
  }): Promise<PhotoAiAssetResult> => {
    try {
      return await invoke<PhotoAiAssetResult>('photo_ai_remove_bg_rgba_raw', payload.rgba, {
        headers: {
          'x-photo-width': String(payload.width),
          'x-photo-height': String(payload.height),
          'x-ai-model': payload.modelId,
          'x-ai-output': payload.outputMode,
        },
      });
    } catch (err) {
      return { success: false, error: String(err) };
    }
  },
};
