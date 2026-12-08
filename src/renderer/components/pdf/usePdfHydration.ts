import { useEffect, useState } from 'react';
import { PdfAnnotation } from './annotations/PdfAnnotationTypes';
import { loadPdfEditorState, readPdfCleanBaseRaw } from '@/lib/pdf/pdfEditorStateIpc';

interface UsePdfHydrationOptions {
  initialFilePath: string | null;
  documentData: Uint8Array;
  cleanBaseRef: React.MutableRefObject<Uint8Array>;
  lastSidecarFingerprintRef: React.MutableRefObject<string>;
  isHydratedRef: React.MutableRefObject<boolean>;
  ensuredCleanBaseRef: React.MutableRefObject<boolean>;
  onHydrate?: (annotations: PdfAnnotation[], rotation: number) => void;
}

export const makeEditorFingerprint = (annotations: PdfAnnotation[], rotation: number) =>
  JSON.stringify({ annotations, rotation });

/** Restores editable annotations, rotation, and clean unflattened base bytes on PDF open. */
export function usePdfHydration({
  initialFilePath,
  documentData,
  cleanBaseRef,
  lastSidecarFingerprintRef,
  isHydratedRef,
  ensuredCleanBaseRef,
  onHydrate,
}: UsePdfHydrationOptions) {
  const [cleanBaseData, setCleanBaseData] = useState<Uint8Array | null>(
    initialFilePath ? null : documentData
  );

  useEffect(() => {
    let cancelled = false;
    isHydratedRef.current = false;
    ensuredCleanBaseRef.current = false;

    const hydrate = async () => {
      if (!initialFilePath) {
        cleanBaseRef.current = documentData;
        lastSidecarFingerprintRef.current = makeEditorFingerprint([], 0);
        isHydratedRef.current = true;
        setCleanBaseData(documentData);
        return;
      }

      const loaded = await loadPdfEditorState(initialFilePath);
      if (cancelled) return;

      let baseBytes = documentData;
      if (loaded?.hasCleanBase) {
        try {
          baseBytes = await readPdfCleanBaseRaw(initialFilePath);
          ensuredCleanBaseRef.current = true;
        } catch {
          baseBytes = documentData;
        }
      }
      if (cancelled) return;

      const restoredAnn = loaded?.annotations ?? [];
      const restoredRot = loaded?.rotation ?? 0;
      cleanBaseRef.current = baseBytes;
      lastSidecarFingerprintRef.current = makeEditorFingerprint(restoredAnn, restoredRot);
      onHydrate?.(restoredAnn, restoredRot);
      isHydratedRef.current = true;
      setCleanBaseData(baseBytes);
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [initialFilePath, documentData, cleanBaseRef, lastSidecarFingerprintRef, isHydratedRef, ensuredCleanBaseRef, onHydrate]);

  return cleanBaseData;
}
