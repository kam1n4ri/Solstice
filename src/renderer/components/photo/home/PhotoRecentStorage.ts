import { PhotoProject } from '../engine/photoTypes';

export interface RecentPhotoItem {
  id: string;
  title: string;
  filePath?: string;
  lastModified: number;
  dimensionsLabel?: string;
  thumbnailDataUrl?: string;
  projectSnapshot?: string;
}

const STORAGE_KEY = 'solstice-photo-recents-v1';
const MAX_LOCAL_ITEMS = 12;

export function formatPhotoDate(timestamp: number): string {
  if (!timestamp) return 'Recently';
  const diffDays = Math.floor((Date.now() - timestamp) / 86_400_000);
  if (diffDays <= 0) {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diffDays === 1) return 'Yesterday';
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function readLocalRecents(): RecentPhotoItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalRecents(items: RecentPhotoItem[]): void {
  try {
    const slim = items.slice(0, MAX_LOCAL_ITEMS).map((item, idx) =>
      idx >= 4 ? { ...item, projectSnapshot: undefined } : item
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  } catch {
    try {
      const bare = items.slice(0, MAX_LOCAL_ITEMS).map((i) => ({ ...i, projectSnapshot: undefined }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bare));
    } catch {
      // Ignore quota failures
    }
  }
}

export function savePhotoToLocalRecents(
  title: string,
  filePath: string | null,
  project: PhotoProject
): void {
  const existing = readLocalRecents();
  const dimensionsLabel = `${project.width} × ${project.height}`;
  const cleanTitle = title.trim() || 'Untitled photo';
  const entryId = filePath || cleanTitle.toLowerCase();

  let projectSnapshot: string | undefined;
  if (!filePath) {
    try {
      projectSnapshot = JSON.stringify(project);
    } catch {
      projectSnapshot = undefined;
    }
  }

  const next: RecentPhotoItem = {
    id: entryId,
    title: cleanTitle,
    filePath: filePath || undefined,
    lastModified: Date.now(),
    dimensionsLabel,
    thumbnailDataUrl: project.thumbnailDataUrl,
    projectSnapshot,
  };

  const merged = [
    next,
    ...existing.filter((item) => {
      if (filePath && item.filePath === filePath) return false;
      if (!filePath && item.title.toLowerCase() === cleanTitle.toLowerCase()) return false;
      return item.id !== entryId;
    }),
  ].slice(0, MAX_LOCAL_ITEMS);

  writeLocalRecents(merged);
}

export function removePhotoFromLocalRecents(item: RecentPhotoItem): void {
  const existing = readLocalRecents();
  writeLocalRecents(
    existing.filter(
      (x) => x.id !== item.id && !(item.filePath && x.filePath === item.filePath)
    )
  );
}

export async function getMergedRecentPhotos(): Promise<RecentPhotoItem[]> {
  const local = readLocalRecents();
  const localByPath = new Map<string, RecentPhotoItem>();
  for (const item of local) {
    if (item.filePath) localByPath.set(item.filePath, item);
  }

  const diskMap = new Map<string, RecentPhotoItem>();
  if (window.solsticeAPI?.getRecentFiles) {
    try {
      const files = await window.solsticeAPI.getRecentFiles();
      for (const f of files || []) {
        if (f.tool === 'photo' && f.filePath) {
          const cached = localByPath.get(f.filePath);
          const cleanName = f.fileName.replace(/\.solphoto$/i, '');
          diskMap.set(f.filePath, {
            id: f.filePath,
            title: cleanName,
            filePath: f.filePath,
            lastModified: f.lastModified || cached?.lastModified || Date.now(),
            dimensionsLabel: cached?.dimensionsLabel,
            thumbnailDataUrl: cached?.thumbnailDataUrl,
          });
        }
      }
    } catch {
      // Fallback to local cache
    }
  }

  const merged: RecentPhotoItem[] = [...diskMap.values()];
  for (const l of local) {
    if (l.filePath && diskMap.has(l.filePath)) continue;
    if (!l.filePath) merged.push(l);
  }

  return merged.sort((a, b) => b.lastModified - a.lastModified);
}
