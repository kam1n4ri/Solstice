import { useState, useEffect, useCallback, useRef } from 'react';
import { PhotoOpenResult } from '@shared/types/photo';
import { PhotoOpenPayload, PhotoProject } from '../engine/photoTypes';
import {
  CanvasPreset,
  createBlankProject,
  createProjectFromImage,
} from '../engine/photoDefaults';
import {
  RecentPhotoItem,
  getMergedRecentPhotos,
  removePhotoFromLocalRecents,
} from './PhotoRecentStorage';

function readImageDimensions(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth || 1200, height: img.naturalHeight || 800 });
    img.onerror = () => resolve({ width: 1200, height: 800 });
    img.src = src;
  });
}

interface UsePhotoHomeOptions {
  onOpenProject: (payload: PhotoOpenPayload) => void;
  initialErrorMessage?: string | null;
  disableFileDrop?: boolean;
}

export function usePhotoHome({
  onOpenProject,
  initialErrorMessage,
  disableFileDrop = false,
}: UsePhotoHomeOptions) {
  const [searchQuery, setSearchQuery] = useState('');
  const [recentItems, setRecentItems] = useState<RecentPhotoItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorToast, setErrorToast] = useState<string | null>(initialErrorMessage || null);
  const [pendingDelete, setPendingDelete] = useState<RecentPhotoItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadRecents = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await getMergedRecentPhotos();
      setRecentItems(list);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecents();
  }, [loadRecents]);

  useEffect(() => {
    if (!initialErrorMessage) return;
    setErrorToast(initialErrorMessage);
    const t = setTimeout(() => setErrorToast(null), 5000);
    return () => clearTimeout(t);
  }, [initialErrorMessage]);

  const openPayloadFromResponse = useCallback(
    async (res: PhotoOpenResult) => {
      if (!res.success) {
        if (res.error) setErrorToast(res.error);
        return;
      }
      if (res.isProject && res.projectJson) {
        try {
          const parsed = JSON.parse(res.projectJson) as PhotoProject;
          onOpenProject({
            title: res.title || parsed.title || 'Untitled photo',
            filePath: res.filePath || null,
            sourcePath: res.sourcePath || null,
            project: parsed,
          });
        } catch {
          setErrorToast('Could not parse project file');
        }
        return;
      }
      if (res.imageDataUrl) {
        const dims = await readImageDimensions(res.imageDataUrl);
        const title = res.title || 'Untitled photo';
        onOpenProject({
          title,
          filePath: res.filePath || null,
          sourcePath: res.sourcePath || null,
          project: createProjectFromImage(title, res.imageDataUrl, dims.width, dims.height),
        });
      }
    },
    [onOpenProject]
  );

  const handleOpenNative = useCallback(async () => {
    if (window.solsticeAPI?.photoOpenFile) {
      const res = await window.solsticeAPI.photoOpenFile();
      await openPayloadFromResponse(res);
    } else {
      fileInputRef.current?.click();
    }
  }, [openPayloadFromResponse]);

  const handleDropBrowserFile = useCallback(
    (file: File) => {
      if (disableFileDrop) return;
      const cleanTitle = file.name.replace(/\.[^.]+$/, '') || 'Untitled photo';
      if (file.name.toLowerCase().endsWith('.solphoto') || file.name.toLowerCase().endsWith('.json')) {
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || '')) as PhotoProject;
            onOpenProject({ title: cleanTitle, filePath: null, sourcePath: null, project: parsed });
          } catch {
            setErrorToast('Invalid .solphoto file');
          }
        };
        reader.readAsText(file);
        return;
      }
      if (!file.type.startsWith('image/')) {
        setErrorToast('Please select an image or .solphoto file');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = String(reader.result || '');
        const dims = await readImageDimensions(dataUrl);
        onOpenProject({
          title: cleanTitle,
          filePath: null,
          sourcePath: null,
          project: createProjectFromImage(cleanTitle, dataUrl, dims.width, dims.height),
        });
      };
      reader.readAsDataURL(file);
    },
    [disableFileDrop, onOpenProject]
  );

  const handleCreateBlank = useCallback(() => {
    const title = 'Untitled photo';
    onOpenProject({
      title,
      filePath: null,
      sourcePath: null,
      project: createBlankProject(title, 1600, 1000, '#ffffff'),
    });
  }, [onOpenProject]);

  const handleSelectPreset = useCallback(
    (preset: CanvasPreset) => {
      const title = preset.label;
      onOpenProject({
        title,
        filePath: null,
        sourcePath: null,
        project: createBlankProject(title, preset.width, preset.height, preset.background),
      });
    },
    [onOpenProject]
  );

  const handleCreateCustom = useCallback(
    (width: number, height: number, transparent: boolean) => {
      const title = 'Untitled photo';
      onOpenProject({
        title,
        filePath: null,
        sourcePath: null,
        project: createBlankProject(title, width, height, transparent ? 'transparent' : '#ffffff'),
      });
    },
    [onOpenProject]
  );

  const handleOpenRecent = useCallback(
    async (item: RecentPhotoItem) => {
      if (item.filePath && window.solsticeAPI?.photoOpenFile) {
        const res = await window.solsticeAPI.photoOpenFile(item.filePath);
        await openPayloadFromResponse(res);
        return;
      }
      if (item.projectSnapshot) {
        try {
          const parsed = JSON.parse(item.projectSnapshot) as PhotoProject;
          onOpenProject({ title: item.title, filePath: null, sourcePath: null, project: parsed });
          return;
        } catch {
          // Ignore malformed snapshot
        }
      }
      setErrorToast('Could not locate project on disk');
    },
    [openPayloadFromResponse, onOpenProject]
  );

  const handleConfirmRemove = (item: RecentPhotoItem) => {
    removePhotoFromLocalRecents(item);
    setRecentItems((prev) => prev.filter((x) => x.id !== item.id));
    setPendingDelete(null);
  };

  const handleConfirmDelete = async (item: RecentPhotoItem) => {
    removePhotoFromLocalRecents(item);
    if (item.filePath && window.solsticeAPI?.deleteFile) {
      await window.solsticeAPI.deleteFile(item.filePath);
    }
    setRecentItems((prev) => prev.filter((x) => x.id !== item.id));
    setPendingDelete(null);
  };

  return {
    searchQuery,
    setSearchQuery,
    recentItems,
    isLoading,
    errorToast,
    setErrorToast,
    pendingDelete,
    setPendingDelete,
    fileInputRef,
    handleOpenNative,
    handleDropBrowserFile,
    handleCreateBlank,
    handleSelectPreset,
    handleCreateCustom,
    handleOpenRecent,
    handleConfirmRemove,
    handleConfirmDelete,
  };
}
