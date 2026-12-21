import { invoke } from '@tauri-apps/api/core';
import { RecentFileRecord } from '@shared/types';
import { pdfjsLib } from '@/components/pdf/pdfjsSetup';
import { readPdfBytesRaw } from '@/lib/pdf/pdfRawIpc';

export interface FilePreviewData {
  status: 'ready' | 'error';
  kind: 'docs' | 'pdf' | 'whiteboard' | 'photo' | 'unknown';
  format?: string;
  textTitle?: string;
  textLines?: string[];
  imageDataUrl?: string;
}

const previewCache = new Map<string, FilePreviewData>();
const inFlight = new Map<string, Promise<FilePreviewData>>();

let pdfQueue: Promise<void> = Promise.resolve();

function cacheKey(file: RecentFileRecord): string {
  return `${file.filePath}::${file.lastModified || 0}`;
}

function toPreviewKind(tool: RecentFileRecord['tool']): FilePreviewData['kind'] {
  if (tool === 'docs' || tool === 'pdf' || tool === 'whiteboard' || tool === 'photo') {
    return tool;
  }
  return 'unknown';
}

export function getCachedFilePreview(file: RecentFileRecord): FilePreviewData | undefined {
  return previewCache.get(cacheKey(file));
}

export function invalidateFilePreview(filePath: string): void {
  const prefix = `${filePath}::`;
  for (const key of previewCache.keys()) {
    if (key.startsWith(prefix)) {
      previewCache.delete(key);
    }
  }
}

function enqueuePdfRender(filePath: string, lastModified = 0): Promise<string | undefined> {
  const run = async (): Promise<string | undefined> => {
    // 1. Check persistent Rust disk thumbnail cache first (<2ms, avoids reading giant PDFs)
    try {
      const cachedBuf = await invoke<ArrayBuffer>('preview_cache_get', {
        filePath,
        lastModified: Math.round(lastModified),
      });
      if (cachedBuf && cachedBuf.byteLength > 0) {
        return URL.createObjectURL(new Blob([cachedBuf], { type: 'image/jpeg' }));
      }
    } catch {
      // Non-Tauri web preview fallback
    }

    // 2. Fallback: stream raw PDF binary (zero JSON bloat) and render Page 1 thumbnail
    let bytes: Uint8Array | undefined;
    try {
      bytes = await readPdfBytesRaw(filePath);
    } catch {
      if (window.solsticeAPI?.pdfReadFile) {
        const res = await window.solsticeAPI.pdfReadFile(filePath);
        if (res?.success && res.data) {
          bytes = res.data instanceof Uint8Array ? res.data.slice() : new Uint8Array(res.data);
        }
      }
    }
    if (!bytes || bytes.byteLength === 0) return undefined;

    const loadingTask = pdfjsLib.getDocument({
      data: bytes.slice(),
      cMapUrl: './pdfjs/cmaps/',
      cMapPacked: true,
      verbosity: 0,
    });

    const pdf = await loadingTask.promise;
    try {
      const page = await pdf.getPage(1);
      const baseViewport = page.getViewport({ scale: 1 });
      const targetWidth = 440;
      const scale = Math.min(2.2, Math.max(0.45, targetWidth / Math.max(1, baseViewport.width)));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
      page.cleanup();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.85)
      );
      if (blob) {
        try {
          const rawBuf = new Uint8Array(await blob.arrayBuffer());
          void invoke('preview_cache_put', rawBuf, {
            headers: {
              'x-file-path': encodeURIComponent(filePath),
              'x-last-modified': String(Math.round(lastModified)),
            },
          }).catch(() => {});
        } catch {
          // Ignore cache write errors
        }
        return URL.createObjectURL(blob);
      }
      return canvas.toDataURL('image/jpeg', 0.85);
    } finally {
      await pdf.destroy().catch(() => {});
    }
  };

  const task = pdfQueue.then(run, run);
  pdfQueue = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

async function renderWhiteboardPreviewUrl(rawJson: string): Promise<string | undefined> {
  try {
    const parsed = JSON.parse(rawJson);
    let elements = Array.isArray(parsed?.elements)
      ? parsed.elements.filter((el: { isDeleted?: boolean }) => el && !el.isDeleted)
      : [];
    let appState = parsed?.appState || {};
    let files = parsed?.files || null;

    if (
      elements.length === 0 &&
      (typeof parsed?.tldrawFileFormatVersion === 'number' ||
        Array.isArray(parsed?.records) ||
        (parsed?.store && typeof parsed.store === 'object'))
    ) {
      const { parseWhiteboardSnapshot } = await import(
        '@/components/whiteboard/whiteboardSnapshotParser'
      );
      const converted = parseWhiteboardSnapshot(rawJson);
      if (converted?.elements) {
        elements = converted.elements.filter((el: { isDeleted?: boolean }) => el && !el.isDeleted);
        appState = converted.appState || {};
        files = converted.files || null;
      }
    }

    if (elements.length === 0) return undefined;

    const { exportToSvg } = await import('@excalidraw/excalidraw');
    const svg = await exportToSvg({
      elements,
      appState: {
        ...appState,
        exportBackground: false,
        viewBackgroundColor: 'transparent',
      },
      files,
      exportPadding: 16,
    });

    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    const xml = new XMLSerializer().serializeToString(svg);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  } catch {
    return undefined;
  }
}

export function loadFilePreview(file: RecentFileRecord): Promise<FilePreviewData> {
  const key = cacheKey(file);
  const hit = previewCache.get(key);
  if (hit) return Promise.resolve(hit);

  const pending = inFlight.get(key);
  if (pending) return pending;

  const promise = (async (): Promise<FilePreviewData> => {
    try {
      if (file.tool === 'pdf') {
        const imageDataUrl = await enqueuePdfRender(file.filePath, file.lastModified);
        const result: FilePreviewData = {
          status: 'ready',
          kind: 'pdf',
          format: 'PDF',
          imageDataUrl,
        };
        previewCache.set(key, result);
        return result;
      }

      if (!window.solsticeAPI?.getFilePreview) {
        const fallback: FilePreviewData = {
          status: 'ready',
          kind: toPreviewKind(file.tool),
          format: file.tool.toUpperCase(),
        };
        previewCache.set(key, fallback);
        return fallback;
      }

      const raw = await window.solsticeAPI.getFilePreview(file.filePath);
      if (!raw?.success) {
        const errRes: FilePreviewData = { status: 'error', kind: toPreviewKind(file.tool) };
        previewCache.set(key, errRes);
        return errRes;
      }

      let imageDataUrl = raw.imageDataUrl;
      if (raw.kind === 'whiteboard' && raw.whiteboardJson) {
        imageDataUrl = await renderWhiteboardPreviewUrl(raw.whiteboardJson);
      }

      const ready: FilePreviewData = {
        status: 'ready',
        kind: raw.kind,
        format: raw.format,
        textTitle: raw.textTitle,
        textLines: raw.textLines,
        imageDataUrl,
      };
      previewCache.set(key, ready);
      return ready;
    } catch {
      const errRes: FilePreviewData = { status: 'error', kind: toPreviewKind(file.tool) };
      previewCache.set(key, errRes);
      return errRes;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, promise);
  return promise;
}
