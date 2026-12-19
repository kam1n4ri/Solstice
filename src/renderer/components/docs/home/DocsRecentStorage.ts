import type { Editor } from '@tiptap/react';

export interface RecentDocItem {
  id: string;
  title: string;
  filePath?: string;
  format: 'docx' | 'md' | 'html' | 'txt';
  lastModified: number;
  fileSize?: number;
  snippet?: string;
  previewHtml?: string;
  starred?: boolean;
}

const STORAGE_KEY = 'solstice_recent_documents';
const DOCS_STARRED_STORAGE_KEY = 'solstice:docs:starred_docs';
const DOCS_DISMISSED_STORAGE_KEY = 'solstice:docs:dismissed_recents';
const SUPPORTED_EXTS = ['.html', '.htm', '.docx', '.md', '.txt'];

function getStarredDocs(): Set<string> {
  try {
    const raw = localStorage.getItem(DOCS_STARRED_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveStarredDocs(set: Set<string>): void {
  try {
    localStorage.setItem(DOCS_STARRED_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

function getDismissedDocs(): Set<string> {
  try {
    const raw = localStorage.getItem(DOCS_DISMISSED_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function dismissRecentDoc(idOrPath: string): void {
  if (!idOrPath) return;
  try {
    const dismissed = getDismissedDocs();
    dismissed.add(idOrPath);
    localStorage.setItem(DOCS_DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(dismissed)));
  } catch {}
}

function undismissRecentDoc(idOrPath: string): void {
  if (!idOrPath) return;
  try {
    const dismissed = getDismissedDocs();
    if (dismissed.delete(idOrPath)) {
      localStorage.setItem(DOCS_DISMISSED_STORAGE_KEY, JSON.stringify(Array.from(dismissed)));
    }
  } catch {}
}

export function getFormatFromPath(
  filePath?: string,
  fallback: RecentDocItem['format'] = 'html'
): RecentDocItem['format'] {
  if (!filePath) return fallback;
  const ext = filePath.split('.').pop()?.toLowerCase();
  if (ext === 'docx' || ext === 'md' || ext === 'txt' || ext === 'html') {
    return ext;
  }
  return fallback;
}

export function recordRecentDocFromEditor(
  editor: Editor | null,
  title: string,
  filePath?: string | null,
  format?: string,
  id?: string
): void {
  const cleanFormat = getFormatFromPath(
    filePath || undefined,
    (format as RecentDocItem['format']) || 'html'
  );
  saveRecentDoc({
    id: id || filePath || undefined,
    title: title || 'Untitled document',
    filePath: filePath || undefined,
    format: cleanFormat,
    snippet: editor ? editor.getText().replace(/\s+/g, ' ').slice(0, 220) : '',
    previewHtml: editor ? editor.getHTML().slice(0, 1000) : '',
  });
}

export function getRecentDocs(): RecentDocItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const starred = getStarredDocs();
    const cleaned = parsed
      .filter(
        (d) =>
          d &&
          typeof d.id === 'string' &&
          !d.id.startsWith('sample-') &&
          (!d.filePath || SUPPORTED_EXTS.some((ext) => d.filePath!.toLowerCase().endsWith(ext)))
      )
      .map((d) => ({
        ...d,
        starred: starred.has(d.filePath || d.id) || Boolean(d.starred),
      }));
    if (cleaned.length !== parsed.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function saveRecentDoc(item: {
  id?: string;
  title: string;
  filePath?: string;
  format?: string;
  fileSize?: number;
  snippet?: string;
  previewHtml?: string;
}): RecentDocItem[] {
  try {
    if (item.filePath && !SUPPORTED_EXTS.some((ext) => item.filePath!.toLowerCase().endsWith(ext))) {
      return getRecentDocs();
    }

    if (item.filePath) undismissRecentDoc(item.filePath);
    if (item.id) undismissRecentDoc(item.id);

    const existing = getRecentDocs();
    const starred = getStarredDocs();
    const cleanFormat = getFormatFromPath(
      item.filePath,
      (item.format as RecentDocItem['format']) || 'html'
    );

    const targetKey = item.filePath || item.id || `doc-${Date.now()}`;
    const prevMatch = existing.find(
      (doc) => doc.id === targetKey || (item.filePath && doc.filePath === item.filePath)
    );
    const filtered = existing.filter((doc) => {
      if (item.filePath && doc.filePath === item.filePath) return false;
      if (item.id && doc.id === item.id) return false;
      if (targetKey && (doc.id === targetKey || doc.filePath === targetKey)) return false;
      return true;
    });

    const newItem: RecentDocItem = {
      id: targetKey,
      title: item.title || 'Untitled document',
      filePath: item.filePath,
      format: cleanFormat,
      lastModified: Date.now(),
      fileSize: item.fileSize ?? prevMatch?.fileSize,
      snippet: item.snippet || '',
      previewHtml: item.previewHtml || '',
      starred: starred.has(targetKey) || Boolean(prevMatch?.starred),
    };

    const updated = [newItem, ...filtered].slice(0, 30);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return getRecentDocs();
  }
}

export function toggleStarredDoc(idOrPath: string): RecentDocItem[] {
  const starred = getStarredDocs();
  if (starred.has(idOrPath)) {
    starred.delete(idOrPath);
  } else {
    starred.add(idOrPath);
  }
  saveStarredDocs(starred);

  const updated = getRecentDocs().map((doc) => {
    const key = doc.filePath || doc.id;
    if (doc.id === idOrPath || doc.filePath === idOrPath || key === idOrPath) {
      return { ...doc, starred: starred.has(idOrPath) };
    }
    return doc;
  });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {}
  return updated;
}

export function removeRecentDoc(idOrPath: string): RecentDocItem[] {
  try {
    const existing = getRecentDocs();
    const updated = existing.filter((d) => d.id !== idOrPath && d.filePath !== idOrPath);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return getRecentDocs();
  }
}

export async function fetchMergedRecentDocs(): Promise<RecentDocItem[]> {
  try {
    if (window.solsticeAPI?.getRecentFiles) {
      const backendFiles = await window.solsticeAPI.getRecentFiles();
      const docsFiles = backendFiles.filter(
        (f) =>
          f.tool === 'docs' &&
          f.filePath &&
          SUPPORTED_EXTS.some((ext) => f.filePath.toLowerCase().endsWith(ext))
      );

      const local = getRecentDocs();
      const localMap = new Map(local.map((d) => [d.filePath || d.id, d]));
      const starred = getStarredDocs();
      const dismissed = getDismissedDocs();
      const seen = new Set<string>();
      const merged: RecentDocItem[] = [];

      for (const file of docsFiles) {
        if (dismissed.has(file.filePath) || seen.has(file.filePath)) continue;
        seen.add(file.filePath);

        const cached = localMap.get(file.filePath);
        const fileFormat = getFormatFromPath(file.filePath, 'html');
        merged.push({
          id: file.filePath,
          title: file.fileName.replace(/\.[^/.]+$/, ''),
          filePath: file.filePath,
          format: fileFormat,
          lastModified: file.lastModified,
          fileSize: file.fileSize,
          snippet: cached?.snippet || '',
          previewHtml: cached?.previewHtml || '',
          starred: starred.has(file.filePath) || Boolean(cached?.starred),
        });
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      return merged;
    }
  } catch (err) {
    console.error('Failed to fetch backend recent files:', err);
  }
  return getRecentDocs();
}

export async function removeRecentDocAsync(
  id: string,
  deleteFromDisk: boolean = true,
  filePath?: string
): Promise<RecentDocItem[]> {
  const existing = getRecentDocs().find((d) => d.id === id || d.filePath === id);
  const targetPath = filePath || existing?.filePath || id;
  let updated = removeRecentDoc(id);
  if (targetPath && targetPath !== id) {
    updated = removeRecentDoc(targetPath);
  }

  if (deleteFromDisk) {
    if (targetPath && window.solsticeAPI?.deleteFile) {
      await window.solsticeAPI.deleteFile(targetPath).catch(console.error);
    } else if (targetPath && window.solsticeAPI?.removeRecentFile) {
      await window.solsticeAPI.removeRecentFile(targetPath, true).catch(console.error);
    }
    undismissRecentDoc(id);
    if (targetPath) undismissRecentDoc(targetPath);
  } else {
    dismissRecentDoc(id);
    if (targetPath) dismissRecentDoc(targetPath);
    if (targetPath && window.solsticeAPI?.removeRecentFile) {
      await window.solsticeAPI.removeRecentFile(targetPath, false).catch(console.error);
    }
  }
  return updated;
}

export function formatDocsDate(timestamp: number): string {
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

export function formatDocsFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
