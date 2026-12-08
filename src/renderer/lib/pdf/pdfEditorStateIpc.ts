import { invoke } from '@tauri-apps/api/core';
import { PdfAnnotation } from '@/components/pdf/annotations/PdfAnnotationTypes';

export interface PdfEditorStatePayload {
  annotations: PdfAnnotation[];
  rotation: number;
}

interface RawEditorStateLoad {
  stateJson?: string | null;
  hasCleanBase?: boolean;
}

function hasTauri(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).__TAURI_INTERNALS__);
}

export async function loadPdfEditorState(
  filePath: string
): Promise<(PdfEditorStatePayload & { hasCleanBase: boolean }) | null> {
  if (!hasTauri() || !filePath) return null;
  try {
    const res = await invoke<RawEditorStateLoad>('pdf_load_editor_state', { filePath });
    let annotations: PdfAnnotation[] = [];
    let rotation = 0;
    if (res?.stateJson) {
      const parsed = JSON.parse(res.stateJson);
      if (Array.isArray(parsed?.annotations)) annotations = parsed.annotations;
      if (typeof parsed?.rotation === 'number') rotation = parsed.rotation;
    }
    return { annotations, rotation, hasCleanBase: Boolean(res?.hasCleanBase) };
  } catch {
    return null;
  }
}

export async function savePdfEditorState(
  filePath: string,
  annotations: PdfAnnotation[],
  rotation: number
): Promise<void> {
  if (!hasTauri() || !filePath) return;
  try {
    await invoke('pdf_save_editor_state', {
      filePath,
      stateJson: JSON.stringify({ annotations, rotation }),
    });
  } catch (err) {
    console.warn('Failed to save PDF editor sidecar state:', err);
  }
}

export async function ensurePdfCleanBaseRaw(filePath: string, bytes: Uint8Array): Promise<void> {
  if (!hasTauri() || !filePath) return;
  const payload =
    bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
      ? bytes.buffer
      : bytes.slice().buffer;
  await invoke('pdf_ensure_clean_base_raw', payload as ArrayBuffer, {
    headers: { 'x-file-path': encodeURIComponent(filePath) },
  });
}

export async function readPdfCleanBaseRaw(filePath: string): Promise<Uint8Array> {
  const buf = await invoke<ArrayBuffer>('pdf_read_clean_base_raw', { filePath });
  return new Uint8Array(buf);
}

export async function clearPdfEditorState(filePath: string | null): Promise<void> {
  if (!hasTauri() || !filePath) return;
  try {
    await invoke('pdf_clear_editor_state', { filePath });
  } catch {}
}
