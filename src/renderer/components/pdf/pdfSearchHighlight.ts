export interface PdfSearchHighlightState {
  query: string;
  caseSensitive: boolean;
  activePageNumber: number | null;
  activeMatchInPage: number | null;
}

interface TextSegment {
  node: Text;
  start: number;
  end: number;
}

interface MatchSlice {
  node: Text;
  localStart: number;
  localEnd: number;
  matchIdx: number;
}

/** Unwraps any search highlight marks inside a rendered PDF.js text layer. */
export function clearSearchHighlights(container: HTMLElement): void {
  const marks = container.querySelectorAll('mark[data-pdf-search-match]');
  if (marks.length === 0) return;

  const parentsToNormalize = new Set<Node>();
  marks.forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) {
      parent.insertBefore(mark.firstChild, mark);
    }
    parent.removeChild(mark);
    parentsToNormalize.add(parent);
  });
  parentsToNormalize.forEach((p) => p.normalize());
}

/** Highlights search matches inside a PDF.js text layer and scrolls the active match into view. */
export function applySearchHighlights(
  container: HTMLElement,
  query: string,
  caseSensitive: boolean,
  activeMatchInPage: number | null
): number {
  clearSearchHighlights(container);

  const trimmed = query.trim();
  if (!trimmed) return 0;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const segments: TextSegment[] = [];
  let fullText = '';
  let node = walker.nextNode() as Text | null;

  while (node) {
    const text = node.nodeValue || '';
    if (text.length > 0) {
      if (fullText.length > 0 && !/\s$/.test(fullText) && !/^\s/.test(text)) {
        fullText += ' ';
      }
      const start = fullText.length;
      fullText += text;
      segments.push({ node, start, end: fullText.length });
    }
    node = walker.nextNode() as Text | null;
  }

  if (segments.length === 0) return 0;

  const haystack = caseSensitive ? fullText : fullText.toLowerCase();
  const needle = caseSensitive ? trimmed : trimmed.toLowerCase();
  const slices: MatchSlice[] = [];

  let matchIdx = 0;
  let pos = haystack.indexOf(needle);
  while (pos !== -1) {
    const matchEnd = pos + needle.length;
    for (const seg of segments) {
      if (seg.end <= pos || seg.start >= matchEnd) continue;
      const localStart = Math.max(0, pos - seg.start);
      const localEnd = Math.min(seg.end - seg.start, matchEnd - seg.start);
      if (localEnd > localStart) {
        slices.push({ node: seg.node, localStart, localEnd, matchIdx });
      }
    }
    matchIdx += 1;
    pos = haystack.indexOf(needle, matchEnd);
  }

  // Wrap from back to front so splitting text nodes preserves earlier offsets
  let activeMark: HTMLElement | null = null;
  for (let i = slices.length - 1; i >= 0; i--) {
    const slice = slices[i];
    const targetNode = slice.node;
    if (!targetNode.parentNode) continue;

    const afterNode = slice.localEnd < (targetNode.nodeValue?.length ?? 0)
      ? targetNode.splitText(slice.localEnd)
      : null;
    const matchNode = slice.localStart > 0 ? targetNode.splitText(slice.localStart) : targetNode;

    const mark = document.createElement('mark');
    mark.setAttribute('data-pdf-search-match', String(slice.matchIdx));
    const isActive = activeMatchInPage !== null && slice.matchIdx === activeMatchInPage;
    mark.className = isActive ? 'pdf-search-match pdf-search-match-active' : 'pdf-search-match';
    if (isActive && !activeMark) {
      activeMark = mark;
    }

    const parent = matchNode.parentNode!;
    parent.insertBefore(mark, afterNode || matchNode.nextSibling);
    mark.appendChild(matchNode);
  }

  if (activeMark) {
    activeMark.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
  }

  return matchIdx;
}
