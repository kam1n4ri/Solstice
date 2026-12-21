import { PhotoDocument, PhotoLayer } from '@shared/types/photo';

export function makeAiId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Reads a saved `.assets/` file and returns a browser Object URL for fast 60fps previewing. */
export async function assetToObjectUrl(assetId: string): Promise<string> {
  if (!window.solsticeAPI?.photoReadAssetRaw) {
    throw new Error('Asset reader unavailable');
  }
  const bytes = await window.solsticeAPI.photoReadAssetRaw(assetId);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/png' });
  return URL.createObjectURL(blob);
}

/** Converts an RGBA pixel buffer (e.g. rendered full canvas) into a PNG Object URL for Before/After comparison. */
export async function rgbaToObjectUrl(
  rgba: Uint8Array,
  width: number,
  height: number
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create preview canvas');
  const clamped = new Uint8ClampedArray(rgba.buffer as ArrayBuffer, rgba.byteOffset, rgba.byteLength);
  ctx.putImageData(new ImageData(clamped, canvas.width, canvas.height), 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Unable to encode preview image');
  return URL.createObjectURL(blob);
}

/** Composites a grayscale matte asset onto a Before image URL so Editable Mask mode previews as a crisp cutout. */
export async function buildMaskedCutoutPreviewUrl(
  beforeUrl: string,
  matteAssetId: string
): Promise<string> {
  if (!window.solsticeAPI?.photoReadAssetRaw) {
    throw new Error('Asset reader unavailable');
  }
  const matteBytes = await window.solsticeAPI.photoReadAssetRaw(matteAssetId);
  const matteBlob = new Blob([matteBytes.buffer as ArrayBuffer], { type: 'image/png' });
  const [beforeBmp, matteBmp] = await Promise.all([
    fetch(beforeUrl).then((r) => r.blob()).then((b) => createImageBitmap(b)),
    createImageBitmap(matteBlob),
  ]);

  try {
    const w = Math.min(2048, beforeBmp.width);
    const scale = w / Math.max(1, beforeBmp.width);
    const h = Math.max(1, Math.round(beforeBmp.height * scale));

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sCtx = srcCanvas.getContext('2d');
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = w;
    maskCanvas.height = h;
    const mCtx = maskCanvas.getContext('2d');
    if (!sCtx || !mCtx) throw new Error('Preview canvas unavailable');

    sCtx.drawImage(beforeBmp, 0, 0, w, h);
    mCtx.drawImage(matteBmp, 0, 0, w, h);
    const srcImg = sCtx.getImageData(0, 0, w, h);
    const maskImg = mCtx.getImageData(0, 0, w, h);
    const sd = srcImg.data;
    const md = maskImg.data;
    for (let i = 0; i < sd.length; i += 4) {
      sd[i + 3] = Math.round((sd[i + 3] * md[i]) / 255);
    }
    sCtx.putImageData(srcImg, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) =>
      srcCanvas.toBlob(resolve, 'image/png')
    );
    if (!blob) throw new Error('Could not build cutout preview');
    return URL.createObjectURL(blob);
  } finally {
    beforeBmp.close();
    matteBmp.close();
  }
}

/** Projects a layer-space grayscale matte PNG into document UV space respecting layer transform. */
export async function projectMatteToDocMaskCanvas(
  matteAssetId: string,
  doc: PhotoDocument,
  layer: PhotoLayer
): Promise<HTMLCanvasElement> {
  if (!window.solsticeAPI?.photoReadAssetRaw) {
    throw new Error('Asset reader unavailable');
  }
  const bytes = await window.solsticeAPI.photoReadAssetRaw(matteAssetId);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/png' });
  const bmp = await createImageBitmap(blob);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(doc.width));
  canvas.height = Math.max(1, Math.round(doc.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bmp.close();
    throw new Error('Could not prepare mask canvas');
  }

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const t = layer.transform;
  const cx = t.x + t.width * 0.5;
  const cy = t.y + t.height * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  if (t.rotation) ctx.rotate((t.rotation * Math.PI) / 180);
  ctx.scale(t.flipX ? -1 : 1, t.flipY ? -1 : 1);
  ctx.drawImage(bmp, -t.width * 0.5, -t.height * 0.5, t.width, t.height);
  ctx.restore();
  bmp.close();

  return canvas;
}
