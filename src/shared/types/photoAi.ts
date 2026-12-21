import { PhotoAssetInfo } from './photo';

export type PhotoAiSubTool = 'upscale' | 'rembg';

export type PhotoAiUpscaleEngine = 'realesrgan' | 'realesrgan-anime' | 'waifu2x' | 'waifu2x-photo';

export type PhotoAiUpscaleScale = 1 | 2 | 4;

export type PhotoAiUpscaleTarget = 'layer' | 'canvas';

export type PhotoAiRembgModelId = 'birefnet-lite' | 'birefnet-general' | 'isnet-anime';

export type PhotoAiRembgOutputMode = 'cutout-layer' | 'layer-mask';

export interface PhotoAiModelStatus {
  id: string;
  name: string;
  subtitle: string;
  kind: string;
  license: string;
  recommended: boolean;
  approxBytes: number;
  installed: boolean;
  installedBytes: number;
}

export interface PhotoAiCapabilities {
  waifu2xReady: boolean;
  realesrganReady: boolean;
  onnxReady: boolean;
  models: PhotoAiModelStatus[];
}

export interface PhotoAiModelProgressEvent {
  modelId: string;
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  stage: 'downloading' | 'ready' | 'canceled' | string;
}

export interface PhotoAiJobProgressEvent {
  kind: 'upscale' | 'rembg' | string;
  stage: string;
  percent: number;
  detail: string;
  gpuName?: string | null;
}

export interface PhotoAiAssetResult {
  success: boolean;
  canceled?: boolean | null;
  asset?: PhotoAssetInfo | null;
  error?: string | null;
}

export interface PhotoAiActionResult {
  success: boolean;
  capabilities?: PhotoAiCapabilities | null;
  error?: string | null;
}
