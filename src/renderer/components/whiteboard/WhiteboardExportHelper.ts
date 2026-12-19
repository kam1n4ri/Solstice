import {
  exportToBlob,
  exportToSvg,
  serializeAsJSON,
} from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { WhiteboardExportFormat } from './WhiteboardHeader';

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode PNG export'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read PNG export'));
    reader.readAsDataURL(blob);
  });
}

export async function exportWhiteboard(
  api: ExcalidrawImperativeAPI,
  title: string,
  format: WhiteboardExportFormat,
  flashStatus: (msg: string) => void
): Promise<void> {
  try {
    flashStatus(`Exporting ${format.toUpperCase()}...`);
    const elements = api.getSceneElements();
    const appState = api.getAppState();
    const files = api.getFiles();

    if (format === 'json' || format === 'excalidraw') {
      const data = serializeAsJSON(elements, appState, files, 'local');
      const res = await window.solsticeAPI?.whiteboardExportFile?.({
        defaultName: title,
        format,
        data,
      });
      if (res?.canceled) {
        flashStatus('All changes saved');
        return;
      }
      if (!res?.success) {
        flashStatus('Export failed');
        return;
      }
      flashStatus(format === 'excalidraw' ? 'Exported .excalidraw' : 'Exported JSON');
      return;
    }

    if (elements.length === 0) {
      flashStatus('Canvas is empty');
      return;
    }

    if (format === 'svg') {
      const svgElement = await exportToSvg({
        elements,
        appState: {
          ...appState,
          exportWithDarkMode: false,
          exportBackground: true,
        },
        files,
        exportPadding: 20,
      });

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svgElement);
      const res = await window.solsticeAPI?.whiteboardExportFile?.({
        defaultName: title,
        format: 'svg',
        data: svgString,
      });
      if (res?.canceled) {
        flashStatus('All changes saved');
        return;
      }
      if (!res?.success) {
        flashStatus('Export failed');
        return;
      }
      flashStatus('Exported SVG');
    } else if (format === 'png') {
      const blob = await exportToBlob({
        elements,
        appState: {
          ...appState,
          exportWithDarkMode: false,
          exportBackground: true,
        },
        files,
        mimeType: 'image/png',
        exportPadding: 20,
      });

      const base64Data = await blobToDataUrl(blob);
      const res = await window.solsticeAPI?.whiteboardExportFile?.({
        defaultName: title,
        format: 'png',
        data: base64Data,
      });
      if (res?.canceled) {
        flashStatus('All changes saved');
        return;
      }
      if (!res?.success) {
        flashStatus('Export failed');
        return;
      }
      flashStatus('Exported PNG');
    }
  } catch (err) {
    console.error('Export error:', err);
    flashStatus('Export failed');
  }
}
