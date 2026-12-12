import React, { useState, useEffect, useCallback } from 'react';
import { PdfHomeView } from './home/PdfHomeView';
import { PdfWorkspace } from './PdfWorkspace';
import { PdfMergeTool } from './tools/PdfMergeTool';
import { PdfSplitTool } from './tools/PdfSplitTool';
import { PdfOrganizeTool } from './tools/PdfOrganizeTool';
import { PdfConvertTool } from './tools/PdfConvertTool';
import { PdfWatermarkTool } from './tools/PdfWatermarkTool';
import { PdfPageNumberTool } from './tools/PdfPageNumberTool';
import { PdfSecurityTool } from './tools/PdfSecurityTool';
import { PdfCompressTool } from './tools/PdfCompressTool';
import { PdfOcrTool } from './tools/PdfOcrTool';
import { PdfRedactTool } from './tools/PdfRedactTool';
import { PdfToDocsTool } from './tools/PdfToDocsTool';

export interface ActivePdfDocument {
  filePath: string | null;
  data: Uint8Array;
  fileName: string;
  sessionId?: string;
}

export type ActivePdfTool =
  | 'merge'
  | 'split'
  | 'organize'
  | 'convert'
  | 'compress'
  | 'ocr'
  | 'redact'
  | 'pdf-to-docs'
  | 'watermark'
  | 'page-numbers'
  | 'security'
  | null;

export const PdfContainer: React.FC = () => {
  const [currentDocument, setCurrentDocument] = useState<ActivePdfDocument | null>(null);
  const [activeTool, setActiveTool] = useState<ActivePdfTool>(null);

  const handleDocumentSelected = useCallback(
    (filePath: string | null, data: Uint8Array, fileName: string) => {
      setCurrentDocument({
        filePath,
        data,
        fileName,
        sessionId: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      });
    },
    []
  );

  // Check URL query parameters for initial file path (?filePath=... or ?path=... or ?file=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialPath = params.get('filePath') || params.get('file') || params.get('path');
    if (initialPath && window.solsticeAPI?.pdfOpenFile) {
      window.solsticeAPI.pdfOpenFile(initialPath).then((res) => {
        if (res.success && res.data && res.filePath) {
          handleDocumentSelected(
            res.filePath,
            new Uint8Array(res.data),
            res.fileName || 'Untitled.pdf'
          );
        }
      });
    }
  }, [handleDocumentSelected]);

  // Listen for file open requests from Electron Main process
  useEffect(() => {
    if (!window.solsticeAPI?.onOpenFileRequested) return;
    const unsubscribe = window.solsticeAPI.onOpenFileRequested((filePath: string) => {
      if (filePath && window.solsticeAPI?.pdfOpenFile) {
        window.solsticeAPI.pdfOpenFile(filePath).then((res) => {
          if (res.success && res.data && res.filePath) {
            handleDocumentSelected(
              res.filePath,
              new Uint8Array(res.data),
              res.fileName || 'Untitled.pdf'
            );
          }
        });
      }
    });

    return () => {
      unsubscribe();
    };
  }, [handleDocumentSelected]);

  const handleBackToHome = useCallback(() => {
    setCurrentDocument(null);
  }, []);

  useEffect(() => {
    if (!currentDocument && window.solsticeAPI?.onSaveAndCloseRequested) {
      return window.solsticeAPI.onSaveAndCloseRequested(() => {
        window.solsticeAPI?.closeWindow?.(true);
      });
    }
  }, [currentDocument]);

  const handleOpenTool = useCallback((toolId: string) => {
    setActiveTool(toolId as ActivePdfTool);
  }, []);

  // Close active standalone tool modal with Escape (blur focused form controls first; respect inner popovers)
  useEffect(() => {
    if (!activeTool) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();
      if (activeEl && (tag === 'input' || tag === 'textarea' || tag === 'select')) {
        activeEl.blur();
        return;
      }
      e.preventDefault();
      setActiveTool(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTool]);

  return (
    <>
      {/* 1. Studio Home or Document Viewer */}
      {!currentDocument ? (
        <PdfHomeView
          onDocumentSelected={handleDocumentSelected}
          onOpenTool={handleOpenTool}
          disableFileDrop={Boolean(activeTool)}
        />
      ) : (
        <PdfWorkspace
          key={currentDocument.sessionId || currentDocument.filePath || currentDocument.fileName}
          document={currentDocument}
          onBackToHome={handleBackToHome}
          onOpenTool={handleOpenTool}
          onDocumentUpdate={handleDocumentSelected}
          isToolModalOpen={Boolean(activeTool)}
        />
      )}

      {/* 2. Standalone iLovePDF Tool Modals */}
      {activeTool === 'merge' && (
        <PdfMergeTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'split' && (
        <PdfSplitTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'organize' && (
        <PdfOrganizeTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'convert' && (
        <PdfConvertTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'watermark' && (
        <PdfWatermarkTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'page-numbers' && (
        <PdfPageNumberTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'security' && (
        <PdfSecurityTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'compress' && (
        <PdfCompressTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'ocr' && (
        <PdfOcrTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'redact' && (
        <PdfRedactTool
          onClose={() => setActiveTool(null)}
          onOpenDocument={(fp, data, fn) => {
            setActiveTool(null);
            handleDocumentSelected(fp, data, fn);
          }}
          currentDocument={currentDocument}
        />
      )}

      {activeTool === 'pdf-to-docs' && (
        <PdfToDocsTool
          onClose={() => setActiveTool(null)}
          currentDocument={currentDocument}
        />
      )}
    </>
  );
};
