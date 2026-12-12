import { useState, useCallback, useEffect } from 'react';
import {
  AnnotationTool,
  PdfAnnotation,
  PdfTextEditAnnotation,
  HIGHLIGHT_COLORS,
  PEN_COLORS,
} from './PdfAnnotationTypes';
import { embedAnnotationsIntoPdf } from './PdfAnnotationSaver';
import { applyPdfTextEdits } from '@/lib/pdf/pdfTextEditService';

export function usePdfAnnotations(disabled: boolean = false) {
  const [history, setHistory] = useState<{
    past: PdfAnnotation[][];
    present: PdfAnnotation[];
    future: PdfAnnotation[][];
  }>({
    past: [],
    present: [],
    future: [],
  });

  const [activeTool, setActiveTool] = useState<AnnotationTool>('select');
  const [highlightColor, setHighlightColor] = useState<string>(HIGHLIGHT_COLORS[0].color);
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState<number>(2.5);
  const [textColor, setTextColor] = useState<string>(PEN_COLORS[0].hex);
  const [textSize, setTextSize] = useState<number>(14);

  const annotations = history.present;
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const addAnnotation = useCallback((annotation: PdfAnnotation) => {
    setHistory((curr) => ({
      past: [...curr.past.slice(-49), curr.present],
      present: [...curr.present, annotation],
      future: [],
    }));
  }, []);

  const updateAnnotation = useCallback(
    (id: string, updater: (ann: PdfAnnotation) => PdfAnnotation) => {
      setHistory((curr) => ({
        past: [...curr.past.slice(-49), curr.present],
        present: curr.present.map((ann) => (ann.id === id ? updater(ann) : ann)),
        future: [],
      }));
    },
    []
  );

  const deleteAnnotation = useCallback((id: string) => {
    setHistory((curr) => ({
      past: [...curr.past.slice(-49), curr.present],
      present: curr.present.filter((ann) => ann.id !== id),
      future: [],
    }));
  }, []);

  const undo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      return {
        past: curr.past.slice(0, -1),
        present: previous,
        future: [curr.present, ...curr.future.slice(0, 49)],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      return {
        past: [...curr.past.slice(-49), curr.present],
        present: curr.future[0],
        future: curr.future.slice(1),
      };
    });
  }, []);

  const hydrateAnnotations = useCallback((initial: PdfAnnotation[]) => {
    setHistory({ past: [], present: initial, future: [] });
  }, []);

  useEffect(() => {
    if (disabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        redo();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key.toLowerCase()) {
        case 'v':
          setActiveTool('select');
          break;
        case 'i':
          setActiveTool('edit-text');
          break;
        case 't':
          setActiveTool('text');
          break;
        case 'p':
          setActiveTool('pen');
          break;
        case 'h':
          setActiveTool('highlight');
          break;
        case 'e':
          setActiveTool('eraser');
          break;
        case 'escape':
          if (!e.defaultPrevented) setActiveTool('select');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, undo, redo]);

  const exportDocumentWithAnnotations = useCallback(
    async (originalBytes: Uint8Array, rotationDelta: number = 0): Promise<Uint8Array> => {
      const textEdits = annotations.filter(
        (a): a is PdfTextEditAnnotation => a.type === 'text-edit'
      );
      const markups = annotations.filter((a) => a.type !== 'text-edit');
      const baseWithEdits =
        textEdits.length > 0 ? await applyPdfTextEdits(originalBytes, textEdits) : originalBytes;
      return await embedAnnotationsIntoPdf(baseWithEdits, markups, rotationDelta);
    },
    [annotations]
  );

  return {
    annotations,
    activeTool,
    setActiveTool,
    highlightColor,
    setHighlightColor,
    penColor,
    setPenColor,
    penWidth,
    setPenWidth,
    textColor,
    setTextColor,
    textSize,
    setTextSize,
    addAnnotation,
    updateAnnotation,
    deleteAnnotation,
    hydrateAnnotations,
    undo,
    canUndo,
    redo,
    canRedo,
    exportDocumentWithAnnotations,
  };
}
