import {
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  clean,
  extractBalancedBlocks,
  extractImgAttrs,
  getAlignment,
  parseColor,
  parseFontSize,
  parseLineSpacing,
  parseParagraphIndent,
  tryParseImage,
} from './docxStyleHelper';

interface SpanStyle {
  font?: string;
  color?: string;
  highlight?: string;
  size?: number;
}

type InlineChild = TextRun | ImageRun | ExternalHyperlink;

const HEADING_MAP: Record<string, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
  h1: HeadingLevel.HEADING_1,
  h2: HeadingLevel.HEADING_2,
  h3: HeadingLevel.HEADING_3,
  h4: HeadingLevel.HEADING_4,
  h5: HeadingLevel.HEADING_5,
  h6: HeadingLevel.HEADING_6,
};

function parseInlineRuns(
  htmlFragment: string,
  opts: { defaultBold?: boolean; defaultItalics?: boolean } = {}
): InlineChild[] {
  const { defaultBold = false, defaultItalics = false } = opts;
  const tokens = htmlFragment.split(/(<[^>]+>)/g).filter(Boolean);
  const runs: InlineChild[] = [];
  const styleStack: SpanStyle[] = [];
  let boldDepth = 0;
  let italicDepth = 0;
  let underlineDepth = 0;
  let strikeDepth = 0;
  let codeDepth = 0;
  let activeLinkHref: string | null = null;
  let activeLinkRuns: TextRun[] = [];

  const pushRun = (run: TextRun) => {
    if (activeLinkHref) {
      activeLinkRuns.push(run);
    } else {
      runs.push(run);
    }
  };

  for (const t of tokens) {
    const l = t.toLowerCase();
    if (/^<a\b/.test(l)) {
      const hrefMatch = t.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? '').trim();
      if (href && !/^(javascript|vbscript|data):/i.test(href)) {
        activeLinkHref = href;
        activeLinkRuns = [];
      }
    } else if (l === '</a>') {
      if (activeLinkHref && activeLinkRuns.length > 0) {
        runs.push(new ExternalHyperlink({ link: activeLinkHref, children: activeLinkRuns }));
      }
      activeLinkHref = null;
      activeLinkRuns = [];
    } else if (/^<(strong|b)(\s|>)/.test(l)) boldDepth++;
    else if (l === '</strong>' || l === '</b>') boldDepth = Math.max(0, boldDepth - 1);
    else if (/^<(em|i)(\s|>)/.test(l)) italicDepth++;
    else if (l === '</em>' || l === '</i>') italicDepth = Math.max(0, italicDepth - 1);
    else if (/^<u(\s|>)/.test(l)) underlineDepth++;
    else if (l === '</u>') underlineDepth = Math.max(0, underlineDepth - 1);
    else if (/^<(s|strike|del)(\s|>)/.test(l)) strikeDepth++;
    else if (l === '</s>' || l === '</strike>' || l === '</del>') strikeDepth = Math.max(0, strikeDepth - 1);
    else if (/^<code(\s|>)/.test(l)) codeDepth++;
    else if (l === '</code>') codeDepth = Math.max(0, codeDepth - 1);
    else if (/^<br\s*\/?>$/.test(l)) {
      pushRun(new TextRun({ break: 1 }));
    } else if (l.startsWith('<img')) {
      const { src, alt, widthPx } = extractImgAttrs(t);
      const imgRun = tryParseImage(src, widthPx);
      runs.push(imgRun || new TextRun({ text: `[Image: ${alt || 'Embedded Image'}]`, italics: true }));
    } else if (l.startsWith('<span') || l.startsWith('<font') || l.startsWith('<mark')) {
      const fontMatch = t.match(/font-family:\s*([^;"]+)/i) || t.match(/face=["']([^"']+)["']/i);
      const colorMatch = t.match(/(?:^|[\s;])color:\s*([^;"]+)/i) || t.match(/color=["']([^"']+)["']/i);
      const bgMatch = t.match(/background-color:\s*([^;"]+)/i) || t.match(/data-color=["']([^"']+)["']/i);
      const sizeMatch = t.match(/font-size:\s*([^;"]+)/i);
      styleStack.push({
        font: fontMatch ? fontMatch[1].split(',')[0].trim().replace(/^['"]+|['"]+$/g, '') : undefined,
        color: parseColor(colorMatch ? colorMatch[1] : undefined),
        highlight: parseColor(bgMatch ? bgMatch[1] : l.startsWith('<mark') ? '#fef08a' : undefined),
        size: parseFontSize(sizeMatch ? sizeMatch[1] : undefined),
      });
    } else if (l === '</span>' || l === '</font>' || l === '</mark>') {
      styleStack.pop();
    } else if (!t.startsWith('<')) {
      const text = clean(t);
      if (text) {
        let effFont: string | undefined;
        let effColor: string | undefined;
        let effHighlight: string | undefined;
        let effSize: number | undefined;
        for (const s of styleStack) {
          if (s.font) effFont = s.font;
          if (s.color) effColor = s.color;
          if (s.highlight) effHighlight = s.highlight;
          if (s.size) effSize = s.size;
        }
        pushRun(
          new TextRun({
            text,
            bold: defaultBold || boldDepth > 0,
            italics: defaultItalics || italicDepth > 0,
            strike: strikeDepth > 0,
            underline: underlineDepth > 0 || Boolean(activeLinkHref) ? {} : undefined,
            font: codeDepth > 0 ? 'Courier New' : effFont || undefined,
            color: effColor || (activeLinkHref ? '2563EB' : undefined),
            shading: effHighlight
              ? { type: ShadingType.CLEAR, color: 'auto', fill: effHighlight }
              : undefined,
            size: effSize,
          })
        );
      }
    }
  }

  if (activeLinkHref && activeLinkRuns.length > 0) {
    runs.push(new ExternalHyperlink({ link: activeLinkHref, children: activeLinkRuns }));
  }

  if (runs.length === 0) {
    const text = clean(htmlFragment.replace(/<[^>]+>/g, '').trim());
    if (text) runs.push(new TextRun({ text, bold: defaultBold, italics: defaultItalics }));
  }
  return runs;
}

function parseTable(tableHtml: string): Table {
  const rowRegex = /<tr[^>]*>(.*?)<\/tr>/gis;
  const rows: TableRow[] = [];
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
    const cellRegex = /<(th|td)([^>]*)>(.*?)<\/\1>/gis;
    const cells: TableCell[] = [];
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
      const isHeader = cellMatch[1].toLowerCase() === 'th';
      const cellAttrs = cellMatch[2] || '';
      const cellContent = cellMatch[3].trim();
      const cellAlign = getAlignment(cellAttrs);
      const runs = parseInlineRuns(cellContent, { defaultBold: isHeader });
      cells.push(
        new TableCell({
          children: [
            new Paragraph({
              alignment: cellAlign,
              children: runs.length ? runs : [new TextRun({ text: '' })],
            }),
          ],
        })
      );
    }
    if (cells.length > 0) rows.push(new TableRow({ children: cells }));
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows:
      rows.length > 0
        ? rows
        : [new TableRow({ children: [new TableCell({ children: [new Paragraph({ text: '' })] })] })],
  });
}

function appendListParagraphs(
  listHtml: string,
  ordered: boolean,
  isTaskList: boolean,
  children: (Paragraph | Table)[],
  depth = 0
): void {
  const items = extractBalancedBlocks(listHtml, 'li');
  let idx = 1;
  const indentLeft = (depth + 1) * 360;

  for (const item of items) {
    const isChecked =
      item.openTag.includes('data-checked="true"') || /\bchecked\b/i.test(item.openTag);
    const prefix = ordered ? `${idx++}. ` : isTaskList ? (isChecked ? '☑ ' : '☐ ') : '• ';

    // Extract nested <ul>/<ol> blocks cleanly so they don't pollute this item's text
    const nestedLists = [
      ...extractBalancedBlocks(item.inner, 'ul').map((b) => ({ ...b, ordered: false })),
      ...extractBalancedBlocks(item.inner, 'ol').map((b) => ({ ...b, ordered: true })),
    ].sort((a, b) => a.start - b.start);

    let ownHtml = item.inner;
    for (let i = nestedLists.length - 1; i >= 0; i--) {
      const nl = nestedLists[i];
      ownHtml = ownHtml.slice(0, nl.start) + ownHtml.slice(nl.end);
    }

    const cleanedOwn = ownHtml.replace(/<label[^>]*>.*?<\/label>/gis, '').trim();
    const runs = parseInlineRuns(cleanedOwn);
    children.push(
      new Paragraph({
        indent: { left: indentLeft },
        children: [new TextRun({ text: prefix }), ...runs],
      })
    );

    for (const nl of nestedLists) {
      const nestedTask = nl.openTag.includes('taskList') || nl.inner.includes('taskItem');
      appendListParagraphs(nl.inner, nl.ordered, nestedTask, children, depth + 1);
    }
  }
}

export async function createDocxFromHtml(html: string): Promise<Uint8Array> {
  const children: (Paragraph | Table)[] = [];
  const blockRegex =
    /<(table|pre|h[1-6]|blockquote|ol|ul|p|div)\b([^>]*)>|<(img|hr)\b[^>]*\/?>/gi;

  let cursor = 0;
  while (cursor < html.length) {
    blockRegex.lastIndex = cursor;
    const match = blockRegex.exec(html);
    if (!match) break;

    const fullOpen = match[0];
    const lowerOpen = fullOpen.toLowerCase();

    if (lowerOpen.startsWith('<hr')) {
      children.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB', space: 1 } },
          children: [],
        })
      );
      cursor = match.index + fullOpen.length;
      continue;
    }

    if (lowerOpen.startsWith('<img')) {
      const { src, alt, widthPx, alignment } = extractImgAttrs(fullOpen);
      const imgRun = tryParseImage(src, widthPx);
      children.push(
        new Paragraph({
          alignment,
          children: [imgRun || new TextRun({ text: `[Image: ${alt || 'Embedded Image'}]`, italics: true })],
        })
      );
      cursor = match.index + fullOpen.length;
      continue;
    }

    const tag = match[1].toLowerCase();
    const subBlocks = extractBalancedBlocks(html.slice(match.index), tag);
    const block = subBlocks[0];
    if (!block) {
      cursor = match.index + fullOpen.length;
      continue;
    }

    cursor = match.index + block.end;
    const innerHtml = block.inner.trim();

    // Handle explicit Solstice Page Break blocks
    if (
      block.openTag.includes('data-page-break="true"') ||
      block.openTag.includes('page-break-divider')
    ) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }

    const alignment = getAlignment(block.openTag);
    const indentLeft = parseParagraphIndent(block.openTag);
    const lineSpacing = parseLineSpacing(block.openTag);

    if (tag === 'table') {
      children.push(parseTable(innerHtml));
    } else if (tag === 'pre') {
      const codeText = clean(innerHtml.replace(/<\/?code[^>]*>/gi, '')).replace(/\r\n/g, '\n');
      for (const line of codeText.split('\n')) {
        children.push(new Paragraph({ children: [new TextRun({ text: line, font: 'Courier New' })] }));
      }
    } else if (tag === 'ol') {
      appendListParagraphs(innerHtml, true, false, children, 0);
    } else if (tag === 'ul') {
      const isTaskList = block.openTag.includes('taskList') || innerHtml.includes('taskItem');
      appendListParagraphs(innerHtml, false, isTaskList, children, 0);
    } else if (tag === 'blockquote') {
      const quoteBlocks = innerHtml.match(/<p[^>]*>.*?<\/p>/gis);
      const segments = quoteBlocks && quoteBlocks.length > 0 ? quoteBlocks : [innerHtml];
      for (const seg of segments) {
        const runs = parseInlineRuns(seg, { defaultItalics: true });
        if (runs.length > 0) {
          children.push(
            new Paragraph({
              alignment,
              indent: { left: (indentLeft || 0) + 480 },
              spacing: lineSpacing ? { line: lineSpacing } : undefined,
              children: runs,
            })
          );
        }
      }
    } else if (tag === 'p' && (!innerHtml || /^<br\s*\/?>$/i.test(innerHtml))) {
      // Preserve intentional blank spacing paragraphs
      children.push(new Paragraph({ children: [] }));
    } else {
      const runs = parseInlineRuns(innerHtml);
      if (runs.length === 0) continue;
      children.push(
        new Paragraph({
          heading: HEADING_MAP[tag],
          alignment,
          indent: indentLeft ? { left: indentLeft } : undefined,
          spacing: lineSpacing ? { line: lineSpacing } : undefined,
          children: runs,
        })
      );
    }
  }

  if (children.length === 0) {
    const cleanText = clean(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    children.push(new Paragraph({ children: [new TextRun({ text: cleanText || 'Empty Document' })] }));
  }

  const doc = new Document({ sections: [{ properties: {}, children }] });
  const arrayBuffer = await Packer.toArrayBuffer(doc);
  return new Uint8Array(arrayBuffer);
}
