export interface ImagePreviewMeta {
  id: string;
  fileSize: number;
  previewUrl: string;
}

export async function readImagePreviewBatch(
  items: { id: string; filePath: string }[]
): Promise<ImagePreviewMeta[]> {
  if (!window.solsticeAPI?.pdfReadFile || items.length === 0) return [];

  const results = await Promise.all(
    items.map(async (item) => {
      if (!item.filePath) return null;
      try {
        const res = await window.solsticeAPI?.pdfReadFile?.(item.filePath);
        if (!res?.success || !res.data) return null;
        const bytes = new Uint8Array(res.data);
        return {
          id: item.id,
          fileSize: res.fileSize ?? bytes.byteLength,
          previewUrl: URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer])),
        };
      } catch {
        return null;
      }
    })
  );

  return results.filter((entry): entry is ImagePreviewMeta => Boolean(entry));
}
