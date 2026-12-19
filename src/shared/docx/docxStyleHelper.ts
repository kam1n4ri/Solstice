import { AlignmentType, ImageRun } from 'docx';

export type Alignment = (typeof AlignmentType)[keyof typeof AlignmentType];

export function clean(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isNaN(code) ? _ : String.fromCodePoint(code);
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isNaN(code) ? _ : String.fromCodePoint(code);
    });
}

export function parseColor(str?: string): string | undefined {
  if (!str) return undefined;
  const hex = str.trim().match(/^#([0-9a-fA-F]{3,8})$/);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return h.slice(0, 6).toUpperCase();
  }
  const rgb = str.match(/^rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) {
    const r = Math.min(255, Math.max(0, parseInt(rgb[1], 10)));
    const g = Math.min(255, Math.max(0, parseInt(rgb[2], 10)));
    const b = Math.min(255, Math.max(0, parseInt(rgb[3], 10)));
    return ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase();
  }
  return undefined;
}

export function parseFontSize(str?: string): number | undefined {
  if (!str) return undefined;
  const match = str.trim().match(/^(\d+(?:\.\d+)?)(px|pt|em|rem)?$/i);
  if (!match) return undefined;
  const val = parseFloat(match[1]);
  const unit = (match[2] || 'px').toLowerCase();
  if (unit === 'pt') return Math.round(val * 2);
  if (unit === 'em' || unit === 'rem') return Math.round(val * 24);
  return Math.round(val * 1.5);
}

export function getAlignment(tagHtml: string): Alignment | undefined {
  const l = tagHtml.toLowerCase();
  if (
    l.includes('text-align: center') ||
    l.includes('has-text-align-center') ||
    l.includes('align="center"') ||
    l.includes('data-alignment="center"')
  ) {
    return AlignmentType.CENTER;
  }
  if (
    l.includes('text-align: right') ||
    l.includes('has-text-align-right') ||
    l.includes('align="right"') ||
    l.includes('data-alignment="right"')
  ) {
    return AlignmentType.RIGHT;
  }
  if (
    l.includes('text-align: justify') ||
    l.includes('has-text-align-justify') ||
    l.includes('align="justify"')
  ) {
    return AlignmentType.JUSTIFIED;
  }
  if (
    l.includes('text-align: left') ||
    l.includes('has-text-align-left') ||
    l.includes('align="left"') ||
    l.includes('data-alignment="left"')
  ) {
    return AlignmentType.LEFT;
  }
  return undefined;
}

/** Extracts paragraph left indent in twips (1px ≈ 15 twips, 1 indent level ≈ 360 twips). */
export function parseParagraphIndent(tagHtml: string): number | undefined {
  const dataIndent = tagHtml.match(/data-indent\s*=\s*["']?(\d+)["']?/i);
  if (dataIndent) {
    const level = parseInt(dataIndent[1], 10);
    if (level > 0) return level * 360;
  }
  const marginMatch = tagHtml.match(/(?:margin-left|padding-left)\s*:\s*(\d+(?:\.\d+)?)(px|pt|em|rem)?/i);
  if (marginMatch) {
    const val = parseFloat(marginMatch[1]);
    const unit = (marginMatch[2] || 'px').toLowerCase();
    if (val > 0) {
      if (unit === 'pt') return Math.round(val * 20);
      if (unit === 'em' || unit === 'rem') return Math.round(val * 240);
      return Math.round(val * 15);
    }
  }
  return undefined;
}

/** Extracts CSS line-height into OOXML 240ths-of-a-line spacing. */
export function parseLineSpacing(tagHtml: string): number | undefined {
  const match = tagHtml.match(/line-height\s*:\s*(\d+(?:\.\d+)?)/i);
  if (!match) return undefined;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val) || val <= 0 || val > 5) return undefined;
  return Math.round(val * 240);
}

export function extractImgAttrs(imgTag: string): {
  src: string;
  alt: string;
  widthPx?: number;
  alignment?: Alignment;
} {
  const srcMatch = imgTag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const altMatch = imgTag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const widthAttr = imgTag.match(/\bwidth\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const widthStyle = imgTag.match(/style\s*=\s*["'][^"']*width\s*:\s*([^;"']+)/i);
  const rawWidth = (widthAttr?.[1] ?? widthAttr?.[2] ?? widthStyle?.[1] ?? '').trim();

  let widthPx: number | undefined;
  if (rawWidth.endsWith('%')) {
    const pct = parseFloat(rawWidth);
    if (Number.isFinite(pct) && pct > 0) {
      widthPx = Math.round(Math.min(100, pct) * 5.6);
    }
  } else if (rawWidth) {
    const px = parseFloat(rawWidth);
    if (Number.isFinite(px) && px > 20) {
      widthPx = Math.min(560, Math.round(px));
    }
  }

  return {
    src: srcMatch ? (srcMatch[1] ?? srcMatch[2] ?? '') : '',
    alt: altMatch ? clean(altMatch[1] ?? altMatch[2] ?? '') : '',
    widthPx,
    alignment: getAlignment(imgTag),
  };
}

export function tryParseImage(src: string, widthPx?: number): ImageRun | null {
  try {
    if (!src.startsWith('data:image/')) return null;
    const headerEnd = src.indexOf(';base64,');
    if (headerEnd === -1) return null;

    const mime = src.slice(5, headerEnd).toLowerCase();
    let type: 'jpg' | 'png' | 'gif' | 'bmp';
    if (mime === 'image/jpeg' || mime === 'image/jpg') type = 'jpg';
    else if (mime === 'image/png') type = 'png';
    else if (mime === 'image/gif') type = 'gif';
    else if (mime === 'image/bmp') type = 'bmp';
    else return null;

    const base64Data = src.slice(headerEnd + 8).replace(/\s+/g, '');
    const binary = atob(base64Data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const width = widthPx || 400;
    const height = Math.round(width * 0.75);
    return new ImageRun({
      type,
      data: bytes,
      transformation: { width, height },
    });
  } catch {
    return null;
  }
}

/** Extracts top-level balanced HTML blocks matching given tag names (handles nested lists cleanly). */
export function extractBalancedBlocks(
  html: string,
  tagName: string
): Array<{ openTag: string; inner: string; start: number; end: number }> {
  const results: Array<{ openTag: string; inner: string; start: number; end: number }> = [];
  const re = new RegExp(`<(\\/?)${tagName}\\b([^>]*)>`, 'gi');
  let depth = 0;
  let blockStart = -1;
  let openTag = '';
  let innerStart = -1;
  let match: RegExpExecArray | null;

  while ((match = re.exec(html)) !== null) {
    const isClose = match[1] === '/';
    if (!isClose) {
      if (depth === 0) {
        blockStart = match.index;
        openTag = match[0];
        innerStart = match.index + match[0].length;
      }
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0 && blockStart !== -1) {
        results.push({
          openTag,
          inner: html.slice(innerStart, match.index),
          start: blockStart,
          end: match.index + match[0].length,
        });
        blockStart = -1;
      }
    }
  }
  return results;
}
