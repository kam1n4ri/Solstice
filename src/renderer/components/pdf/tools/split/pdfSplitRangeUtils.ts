import { SplitGroup, SplitResultFile } from './PdfSplitTypes';

/** Converts sorted cut page numbers (e.g. [4, 8]) into sequential output groups. */
export function buildGroupsFromCuts(cuts: number[], totalPages: number): SplitGroup[] {
  if (totalPages <= 0) return [];
  const cleanCuts = Array.from(
    new Set(cuts.filter((c) => Number.isInteger(c) && c >= 1 && c < totalPages))
  ).sort((a, b) => a - b);

  const groups: SplitGroup[] = [];
  let start = 1;
  cleanCuts.forEach((cutAfter, idx) => {
    groups.push({
      index: idx + 1,
      fromPage: start,
      toPage: cutAfter,
      label: start === cutAfter ? `p. ${start}` : `pp. ${start}–${cutAfter}`,
    });
    start = cutAfter + 1;
  });

  groups.push({
    index: groups.length + 1,
    fromPage: start,
    toPage: totalPages,
    label: start === totalPages ? `p. ${start}` : `pp. ${start}–${totalPages}`,
  });

  return groups;
}

export function formatGroupsAsRanges(groups: SplitGroup[]): string {
  return groups
    .map((g) => (g.fromPage === g.toPage ? `${g.fromPage}` : `${g.fromPage}-${g.toPage}`))
    .join(', ');
}

export function parseCustomRangeText(raw: string, totalPages: number): SplitGroup[] {
  if (totalPages <= 0) return [];
  const tokens = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const groups: SplitGroup[] = [];

  for (const token of tokens) {
    if (token.includes('-')) {
      const [a, b] = token.split('-').map((v) => parseInt(v.trim(), 10));
      if (!isNaN(a) && !isNaN(b)) {
        const fromPage = Math.max(1, Math.min(totalPages, Math.min(a, b)));
        const toPage = Math.max(1, Math.min(totalPages, Math.max(a, b)));
        groups.push({
          index: groups.length + 1,
          fromPage,
          toPage,
          label: fromPage === toPage ? `p. ${fromPage}` : `pp. ${fromPage}–${toPage}`,
        });
      }
    } else {
      const p = parseInt(token, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages) {
        groups.push({
          index: groups.length + 1,
          fromPage: p,
          toPage: p,
          label: `p. ${p}`,
        });
      }
    }
  }
  return groups;
}

/** Collapses a Set of selected 1-based page numbers into compact range text (e.g. "1-3, 5"). */
export function selectedSetToRangeText(selected: Set<number>): string {
  const sorted = Array.from(selected).sort((a, b) => a - b);
  if (sorted.length === 0) return '';

  const tokens: string[] = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      tokens.push(start === end ? `${start}` : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  tokens.push(start === end ? `${start}` : `${start}-${end}`);
  return tokens.join(', ');
}

export function expandGroupsToPageSet(groups: SplitGroup[]): Set<number> {
  const out = new Set<number>();
  groups.forEach((g) => {
    for (let p = g.fromPage; p <= g.toPage; p++) out.add(p);
  });
  return out;
}

export function buildIntervalCuts(interval: number, totalPages: number): number[] {
  const step = Math.max(1, interval);
  const cuts: number[] = [];
  for (let p = step; p < totalPages; p += step) {
    cuts.push(p);
  }
  return cuts;
}

export async function executeSplitApi(options: {
  filePath: string | null;
  fileData: Uint8Array | null;
  mode: 'ranges' | 'extract-all';
  ranges: string;
  fileName: string;
}): Promise<{ results?: SplitResultFile[]; error?: string; canceled?: boolean }> {
  if (!window.solsticeAPI?.pdfSplit) {
    return { error: 'PDF split API is not available.' };
  }
  const { filePath, fileData, mode, ranges, fileName } = options;
  const res = await window.solsticeAPI.pdfSplit({
    filePath: filePath || undefined,
    fileData: !filePath && fileData ? Array.from(fileData) : undefined,
    mode,
    ranges: mode === 'ranges' ? ranges : undefined,
    baseName: fileName.replace(/\.pdf$/i, ''),
  });

  if (res.success && res.outputFiles) {
    return {
      results: res.outputFiles.map((f) => ({
        filePath: f.filePath,
        fileName: f.fileName,
        pageCount: f.pageCount,
        fileSize: f.fileSize,
        data: f.data ? new Uint8Array(f.data) : undefined,
      })),
    };
  }
  if (!res.canceled && res.error) {
    return { error: res.error };
  }
  return { canceled: true };
}
