import { invoke } from '@tauri-apps/api/core';

export interface ImagePreviewMeta {
  id: string;
  fileSize: number;
  previewUrl: string;
}

interface NativeThumbResult {
  success: boolean;
  fileSize: number;
  dataUrl?: string;
}

const MAX_THUMB_DIM = 420;

/** Yields one macrotask so UI interactions never stall during batch preview loading. */
export function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Downscales an in-memory Blob/File via offscreen canvas (used for browser-dropped files). */
export async function buildScaledImageThumbnail(blob: Blob): Promise<string> {
  try {
    if (typeof createImageBitmap !== 'function') {
      return URL.createObjectURL(blob);
    }
    const bitmap = await createImageBitmap(blob);
    try {
      const largest = Math.max(bitmap.width, bitmap.height);
      if (largest <= MAX_THUMB_DIM) {
        return URL.createObjectURL(blob);
      }
      const scale = MAX_THUMB_DIM / largest;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return URL.createObjectURL(blob);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const thumbBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.86)
      );
      return URL.createObjectURL(thumbBlob || blob);
    } finally {
      bitmap.close?.();
    }
  } catch {
    return URL.createObjectURL(blob);
  }
}

/** Generates compact (~20 KB) thumbnails on Rust background threads so 50+ MB images load instantly. */
export async function readImagePreviewBatch(
  items: { id: string; filePath: string }[]
): Promise<ImagePreviewMeta[]> {
  if (items.length === 0) return [];

  const output: ImagePreviewMeta[] = [];
  for (const item of items) {
    if (!item.filePath) continue;
    try {
      const native = await invoke<NativeThumbResult>('image_generate_thumbnail', {
        filePath: item.filePath,
        maxDimension: MAX_THUMB_DIM,
      }).catch(() => null);

      if (native?.success && native.dataUrl) {
        output.push({
          id: item.id,
          fileSize: native.fileSize || 0,
          previewUrl: native.dataUrl,
        });
        await yieldToMainThread();
        continue;
      }

      // Fallback when running outside Tauri desktop runtime
      if (window.solsticeAPI?.pdfReadFile) {
        const res = await window.solsticeAPI.pdfReadFile(item.filePath);
        if (res?.success && res.data) {
          const bytes = res.data instanceof Uint8Array ? res.data : new Uint8Array(res.data);
          const previewUrl = await buildScaledImageThumbnail(
            new Blob([bytes.buffer as ArrayBuffer])
          );
          output.push({
            id: item.id,
            fileSize: res.fileSize ?? bytes.byteLength,
            previewUrl,
          });
        }
      }
    } catch {
      // Ignore single unreadable preview
    }
    await yieldToMainThread();
  }

  return output;
}
