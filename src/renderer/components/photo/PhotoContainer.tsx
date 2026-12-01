import React, { useState, useEffect, useMemo, Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { PhotoOpenPayload, PhotoProject } from './engine/photoTypes';
import { createProjectFromImage } from './engine/photoDefaults';
import { PhotoHomeView } from './home/PhotoHomeView';

const PhotoViewLazy = lazy(() =>
  import('./PhotoView').then((m) => ({ default: m.PhotoView }))
);

function loadImgSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1200, height: img.naturalHeight || 800 });
    img.onerror = () => resolve({ width: 1200, height: 800 });
    img.src = src;
  });
}

async function openPathPayload(path: string): Promise<{ payload?: PhotoOpenPayload; error?: string }> {
  const res = await window.solsticeAPI?.photoOpenFile?.(path);
  if (!res || !res.success) {
    return { error: res?.error || `Could not open photo: ${path}` };
  }
  if (res.isProject && res.projectJson) {
    const project = JSON.parse(res.projectJson) as PhotoProject;
    return {
      payload: {
        title: res.title || project.title || 'Untitled photo',
        filePath: res.filePath || null,
        sourcePath: res.sourcePath || null,
        project,
      },
    };
  }
  if (res.imageDataUrl) {
    const dims = await loadImgSize(res.imageDataUrl);
    const title = res.title || 'Untitled photo';
    return {
      payload: {
        title,
        filePath: res.filePath || null,
        sourcePath: res.sourcePath || null,
        project: createProjectFromImage(title, res.imageDataUrl, dims.width, dims.height),
      },
    };
  }
  return { error: 'Unsupported photo format' };
}

export const PhotoContainer: React.FC = () => {
  const [activeProject, setActiveProject] = useState<PhotoOpenPayload | null>(null);
  const initialFilePath = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('filePath') || params.get('file') || params.get('path');
  }, []);
  const [isColdLoading, setIsColdLoading] = useState(Boolean(initialFilePath));
  const [coldError, setColdError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialFilePath) {
      setIsColdLoading(false);
      return;
    }
    openPathPayload(initialFilePath)
      .then((out) => {
        if (out.payload) setActiveProject(out.payload);
        else if (out.error) setColdError(out.error);
      })
      .catch((err) => setColdError(err instanceof Error ? err.message : String(err)))
      .finally(() => setIsColdLoading(false));
  }, [initialFilePath]);

  useEffect(() => {
    return window.solsticeAPI?.onOpenFileRequested?.(async (filePath) => {
      if (!filePath) return;
      const out = await openPathPayload(filePath).catch(() => ({ error: 'Failed to open file' }));
      if (out && 'payload' in out && out.payload) setActiveProject(out.payload);
    });
  }, []);

  useEffect(() => {
    if (!activeProject) {
      return window.solsticeAPI?.onSaveAndCloseRequested?.(() => {
        window.solsticeAPI?.closeWindow?.(true);
      });
    }
  }, [activeProject]);

  if (isColdLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen w-screen bg-surface-container-low text-on-surface select-none">
        <div className="flex items-baseline mb-2">
          <span className="text-2xl font-bold tracking-tight">Solstice</span>
          <span className="font-caveat text-3xl font-bold text-fuchsia-700/80 dark:text-fuchsia-300/90 ml-1.5 lowercase">
            photo
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-on-surface-variant font-medium">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-fuchsia-700/80 dark:text-fuchsia-300/90" />
          <span>Opening project...</span>
        </div>
      </div>
    );
  }

  if (!activeProject) {
    return (
      <PhotoHomeView
        initialErrorMessage={coldError}
        onOpenProject={(payload) => setActiveProject(payload)}
      />
    );
  }

  const key = activeProject.filePath || activeProject.sourcePath || activeProject.title || 'photo';

  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center h-screen w-screen bg-surface-container-low text-on-surface select-none">
          <div className="flex items-center gap-2 text-xs text-on-surface-variant font-medium">
            <Loader2 className="h-4 w-4 animate-spin text-fuchsia-700/80 dark:text-fuchsia-300/90" />
            <span>Loading studio...</span>
          </div>
        </div>
      }
    >
      <PhotoViewLazy
        key={key}
        initialData={activeProject}
        onBackToHome={() => setActiveProject(null)}
      />
    </Suspense>
  );
};
