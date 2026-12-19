import { WHITEBOARD_RECENT_STORAGE_KEY } from '../WhiteboardConstants';

const WHITEBOARD_STARRED_STORAGE_KEY = 'solstice:whiteboard:starred_boards';
const WHITEBOARD_DISMISSED_STORAGE_KEY = 'solstice:whiteboard:dismissed_recents';

export type WhiteboardFileFormat = 'excalidraw' | 'tldr' | 'solstice' | 'json';

export interface RecentWhiteboardItem {
  id: string;
  title: string;
  filePath?: string | null;
  format?: WhiteboardFileFormat;
  lastModified: number;
  fileSize?: number;
  starred?: boolean;
}

function getStarredWhiteboards(): Set<string> {
  try {
    const raw = localStorage.getItem(WHITEBOARD_STARRED_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveStarredWhiteboards(set: Set<string>): void {
  try {
    localStorage.setItem(WHITEBOARD_STARRED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

function getDismissedWhiteboards(): Set<string> {
  try {
    const raw = localStorage.getItem(WHITEBOARD_DISMISSED_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function dismissRecentWhiteboard(idOrPath: string): void {
  if (!idOrPath) return;
  try {
    const dismissed = getDismissedWhiteboards();
    dismissed.add(idOrPath);
    localStorage.setItem(WHITEBOARD_DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(dismissed)));
  } catch {}
}

function undismissRecentWhiteboard(idOrPath: string): void {
  if (!idOrPath) return;
  try {
    const dismissed = getDismissedWhiteboards();
    if (dismissed.delete(idOrPath)) {
      localStorage.setItem(WHITEBOARD_DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(dismissed)));
    }
  } catch {}
}

export function getWhiteboardFormatFromPath(filePath?: string | null): WhiteboardFileFormat {
  if (!filePath) return 'excalidraw';
  const ext = filePath.split('.').pop()?.toLowerCase();
  if (ext === 'tldr' || ext === 'solstice' || ext === 'json' || ext === 'excalidraw') {
    return ext;
  }
  return 'excalidraw';
}

export function formatWhiteboardDate(timestamp: number): string {
  const now = Date.now();
  const diffMinutes = Math.floor((now - timestamp) / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatWhiteboardFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function getLocalRecentWhiteboards(): RecentWhiteboardItem[] {
  try {
    const raw = localStorage.getItem(WHITEBOARD_RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const starred = getStarredWhiteboards();
    return parsed
      .filter((item) => item && typeof item.id === 'string')
      .map((item) => ({
        ...item,
        format: item.format || getWhiteboardFormatFromPath(item.filePath),
        starred: starred.has(item.filePath || item.id) || Boolean(item.starred),
      }));
  } catch {
    return [];
  }
}

export async function fetchMergedRecentWhiteboards(): Promise<RecentWhiteboardItem[]> {
  const mergedMap = new Map<string, RecentWhiteboardItem>();
  const dismissed = getDismissedWhiteboards();
  const starred = getStarredWhiteboards();

  try {
    if (window.solsticeAPI?.getRecentFiles) {
      const backendFiles = await window.solsticeAPI.getRecentFiles();
      backendFiles
        .filter((f) => f.tool === 'whiteboard' && f.filePath)
        .forEach((f) => {
          const key = f.filePath;
          if (dismissed.has(key)) return;
          const cleanTitle = f.fileName
            .replace(/\.(excalidraw|tldr|json|solstice)$/i, '')
            .replace(/[/\\?%*:|"<>]/g, ' ')
            .trim();

          mergedMap.set(key, {
            id: key,
            title: cleanTitle || 'Untitled whiteboard',
            filePath: f.filePath,
            format: getWhiteboardFormatFromPath(f.filePath),
            lastModified: f.lastModified || Date.now(),
            fileSize: f.fileSize,
            starred: starred.has(key),
          });
        });

      const merged = Array.from(mergedMap.values()).sort((a, b) => b.lastModified - a.lastModified);
      try {
        localStorage.setItem(WHITEBOARD_RECENT_STORAGE_KEY, JSON.stringify(merged));
      } catch {}
      return merged;
    }
  } catch (err) {
    console.error('Failed to fetch backend recent whiteboards:', err);
  }

  return getLocalRecentWhiteboards()
    .filter((item) => {
      const key = item.filePath || item.id;
      return !dismissed.has(key) && !dismissed.has(item.id);
    })
    .sort((a, b) => b.lastModified - a.lastModified);
}

export function saveRecentWhiteboard(item: RecentWhiteboardItem): void {
  try {
    if (item.filePath) undismissRecentWhiteboard(item.filePath);
    if (item.id) undismissRecentWhiteboard(item.id);
    const localItems = getLocalRecentWhiteboards();
    const starred = getStarredWhiteboards();
    const key = item.filePath || item.id;
    const prev = localItems.find(
      (existing) => existing.id === item.id || (item.filePath && existing.filePath === item.filePath)
    );
    const filtered = localItems.filter(
      (existing) => existing.id !== item.id && (!item.filePath || existing.filePath !== item.filePath)
    );
    filtered.unshift({
      ...item,
      id: key,
      format: item.format || getWhiteboardFormatFromPath(item.filePath),
      fileSize: item.fileSize ?? prev?.fileSize,
      starred: starred.has(key) || Boolean(prev?.starred),
    });
    localStorage.setItem(WHITEBOARD_RECENT_STORAGE_KEY, JSON.stringify(filtered.slice(0, 30)));
  } catch (err) {
    console.error('Failed to save recent whiteboard to local storage:', err);
  }
}

export function toggleStarredWhiteboard(idOrPath: string): RecentWhiteboardItem[] {
  const starred = getStarredWhiteboards();
  if (starred.has(idOrPath)) {
    starred.delete(idOrPath);
  } else {
    starred.add(idOrPath);
  }
  saveStarredWhiteboards(starred);

  const updated = getLocalRecentWhiteboards().map((item) => {
    const key = item.filePath || item.id;
    if (item.id === idOrPath || item.filePath === idOrPath || key === idOrPath) {
      return { ...item, starred: starred.has(idOrPath) };
    }
    return item;
  });
  try {
    localStorage.setItem(WHITEBOARD_RECENT_STORAGE_KEY, JSON.stringify(updated));
  } catch {}
  return updated;
}

export async function removeRecentWhiteboardAsync(
  id: string,
  filePath?: string | null,
  deleteFromDisk: boolean = true
): Promise<void> {
  try {
    const localItems = getLocalRecentWhiteboards();
    const filtered = localItems.filter(
      (item) => item.id !== id && (!filePath || item.filePath !== filePath)
    );
    localStorage.setItem(WHITEBOARD_RECENT_STORAGE_KEY, JSON.stringify(filtered));
  } catch (err) {
    console.error('Failed to remove from local storage:', err);
  }

  const targetPath = filePath || (id.includes('/') || id.includes('\\') ? id : null);
  if (deleteFromDisk) {
    if (targetPath && window.solsticeAPI?.deleteFile) {
      try {
        await window.solsticeAPI.deleteFile(targetPath);
      } catch (err) {
        console.error('Failed to delete whiteboard file from disk:', err);
      }
    }
    if (targetPath) undismissRecentWhiteboard(targetPath);
    undismissRecentWhiteboard(id);
  } else {
    if (targetPath) dismissRecentWhiteboard(targetPath);
    dismissRecentWhiteboard(id);
    if (targetPath && window.solsticeAPI?.removeRecentFile) {
      try {
        await window.solsticeAPI.removeRecentFile(targetPath, false);
      } catch (err) {
        console.error('Failed to remove from backend recent files store:', err);
      }
    }
  }
}
