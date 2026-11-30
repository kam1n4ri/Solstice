import { useState, useEffect, useRef, useCallback } from 'react';
import { pdfjsLib, PDFDocumentProxy, PDFPageProxy } from './pdfjsSetup';

export interface PageDimensions {
  width: number;
  height: number;
}

export interface PdfPasswordPromptState {
  required: boolean;
  incorrect: boolean;
}

export interface PdfDocumentState {
  doc: PDFDocumentProxy | null;
  numPages: number;
  outline: any[] | null;
  defaultPageDimensions: PageDimensions;
  isLoading: boolean;
  error: string | null;
  passwordPrompt: PdfPasswordPromptState;
  submitPassword: (password: string) => void;
  getPage: (pageNumber: number) => Promise<PDFPageProxy>;
}

export function usePdfDocument(data: Uint8Array | null): PdfDocumentState {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [outline, setOutline] = useState<any[] | null>(null);
  const [defaultDims, setDefaultDims] = useState<PageDimensions>({ width: 595.28, height: 841.89 });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [passwordPrompt, setPasswordPrompt] = useState<PdfPasswordPromptState>({
    required: false,
    incorrect: false,
  });

  const pageCacheRef = useRef<Map<number, PDFPageProxy>>(new Map());
  const activeTaskRef = useRef<any>(null);
  const passwordCallbackRef = useRef<((password: string) => void) | null>(null);

  useEffect(() => {
    if (!data || data.byteLength === 0) {
      setDoc(null);
      setNumPages(0);
      setOutline(null);
      setIsLoading(false);
      setPasswordPrompt({ required: false, incorrect: false });
      return;
    }

    let isCancelled = false;
    setIsLoading(true);
    setError(null);
    setPasswordPrompt({ required: false, incorrect: false });
    passwordCallbackRef.current = null;
    pageCacheRef.current.clear();

    const loadDoc = async () => {
      try {
        // Clone byte array to ensure an independent ArrayBuffer
        const bytes = data.slice();
        const loadingTask = pdfjsLib.getDocument({
          data: bytes,
          cMapUrl: './pdfjs/cmaps/',
          cMapPacked: true,
        });
        loadingTask.onPassword = (updatePassword: (pw: string) => void, reason: number) => {
          if (isCancelled) return;
          passwordCallbackRef.current = updatePassword;
          setIsLoading(false);
          setPasswordPrompt({
            required: true,
            incorrect: reason === 2,
          });
        };
        activeTaskRef.current = loadingTask;

        const loadedDoc = await loadingTask.promise;
        if (isCancelled) {
          loadedDoc.destroy();
          return;
        }
        passwordCallbackRef.current = null;
        setPasswordPrompt({ required: false, incorrect: false });

        // Fetch outline (TOC / bookmarks)
        let docOutline: any[] | null = null;
        try {
          docOutline = await loadedDoc.getOutline();
        } catch {
          docOutline = null;
        }

        // Cache Page 1 dimensions as standard viewport baseline
        let dims: PageDimensions = { width: 595.28, height: 841.89 };
        if (loadedDoc.numPages > 0) {
          try {
            const page1 = await loadedDoc.getPage(1);
            const vp = page1.getViewport({ scale: 1 });
            dims = { width: vp.width, height: vp.height };
            pageCacheRef.current.set(1, page1);
          } catch (e) {
            console.warn('Failed to load Page 1 dimensions:', e);
          }
        }

        if (!isCancelled) {
          setDoc(loadedDoc);
          setNumPages(loadedDoc.numPages);
          setOutline(docOutline);
          setDefaultDims(dims);
          setIsLoading(false);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('[PDF-ENGINE] Failed to parse document:', err);
          setError(err instanceof Error ? err.message : 'Failed to render PDF document');
          setIsLoading(false);
        }
      }
    };

    loadDoc();

    return () => {
      isCancelled = true;
      if (activeTaskRef.current?.destroy) {
        activeTaskRef.current.destroy().catch(() => {});
      }
      pageCacheRef.current.clear();
    };
  }, [data]);

  const getPage = useCallback(
    async (pageNumber: number): Promise<PDFPageProxy> => {
      if (!doc) {
        throw new Error('PDF document not loaded');
      }
      if (pageCacheRef.current.has(pageNumber)) {
        return pageCacheRef.current.get(pageNumber)!;
      }
      const page = await doc.getPage(pageNumber);
      pageCacheRef.current.set(pageNumber, page);
      return page;
    },
    [doc]
  );

  const submitPassword = useCallback((password: string) => {
    if (!passwordCallbackRef.current) return;
    setIsLoading(true);
    setPasswordPrompt((prev) => ({ ...prev, incorrect: false }));
    passwordCallbackRef.current(password);
  }, []);

  return {
    doc,
    numPages,
    outline,
    defaultPageDimensions: defaultDims,
    isLoading,
    error,
    passwordPrompt,
    submitPassword,
    getPage,
  };
}
