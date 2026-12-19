import {
  RecipeDefinition,
  RecipeNode,
  RecipeNodeKind,
  RecipePortType,
} from '@shared/types/recipes';

export interface RecipeNodeSpec {
  kind: RecipeNodeKind;
  label: string;
  shortDesc: string;
  group: 'io' | 'convert' | 'pdf';
  inputPort: RecipePortType | null;
  outputPort: RecipePortType | null;
  defaultConfig: Record<string, unknown>;
}

export const RECIPE_NODE_SPECS: RecipeNodeSpec[] = [
  {
    kind: 'input_files',
    label: 'Input Files',
    shortDesc: 'Drop or pick PDFs or images to start',
    group: 'io',
    inputPort: null,
    outputPort: 'any',
    defaultConfig: {},
  },
  {
    kind: 'pdf_to_images',
    label: 'PDF to Images',
    shortDesc: 'Render every page in order as crisp images',
    group: 'convert',
    inputPort: 'pdf',
    outputPort: 'images',
    defaultConfig: { dpi: 220, format: 'jpg', quality: 92 },
  },
  {
    kind: 'images_to_pdf',
    label: 'Images to PDF',
    shortDesc: 'Combine ordered images back into a PDF',
    group: 'convert',
    inputPort: 'images',
    outputPort: 'pdf',
    defaultConfig: { fitMode: 'original', margin: 0 },
  },
  {
    kind: 'pdf_to_docs',
    label: 'PDF to Doc',
    shortDesc: 'Convert PDF into an editable Solstice Doc',
    group: 'convert',
    inputPort: 'pdf',
    outputPort: 'doc',
    defaultConfig: {},
  },
  {
    kind: 'pdf_merge',
    label: 'Merge PDFs',
    shortDesc: 'Join multiple PDFs into one file',
    group: 'pdf',
    inputPort: 'pdf',
    outputPort: 'pdf',
    defaultConfig: {},
  },
  {
    kind: 'pdf_extract_pages',
    label: 'Extract Pages',
    shortDesc: 'Keep only specific pages or ranges',
    group: 'pdf',
    inputPort: 'pdf',
    outputPort: 'pdf',
    defaultConfig: { pages: '1-5' },
  },
  {
    kind: 'pdf_compress',
    label: 'Compress PDF',
    shortDesc: 'Shrink file size cleanly offline',
    group: 'pdf',
    inputPort: 'pdf',
    outputPort: 'pdf',
    defaultConfig: { preset: 'balanced' },
  },
  {
    kind: 'pdf_ocr',
    label: 'OCR PDF',
    shortDesc: 'Make scanned pages searchable with text',
    group: 'pdf',
    inputPort: 'pdf',
    outputPort: 'pdf',
    defaultConfig: { lang: 'eng', skipTextPages: true },
  },
  {
    kind: 'pdf_protect',
    label: 'Protect PDF',
    shortDesc: 'Lock PDF with AES-256 encryption',
    group: 'pdf',
    inputPort: 'pdf',
    outputPort: 'pdf',
    defaultConfig: { password: '', allowPrint: true, allowCopy: false },
  },
  {
    kind: 'pdf_unlock',
    label: 'Unlock PDF',
    shortDesc: 'Remove password protection from a PDF',
    group: 'pdf',
    inputPort: 'pdf',
    outputPort: 'pdf',
    defaultConfig: { password: '' },
  },
  {
    kind: 'output_save',
    label: 'Rename & Save',
    shortDesc: 'Auto-name with counter and save output',
    group: 'io',
    inputPort: 'any',
    outputPort: null,
    defaultConfig: {
      namePattern: '{name}',
      destination: 'solstice',
      exportDir: '',
    },
  },
];

export function getNodeSpec(kind: RecipeNodeKind): RecipeNodeSpec {
  return (
    RECIPE_NODE_SPECS.find((s) => s.kind === kind) ?? RECIPE_NODE_SPECS[0]
  );
}

export function canConnectNodeKinds(
  fromKind: RecipeNodeKind,
  toKind: RecipeNodeKind
): boolean {
  const from = getNodeSpec(fromKind).outputPort;
  const to = getNodeSpec(toKind).inputPort;
  if (!from || !to) return false;
  if (from === 'any' || to === 'any') return true;
  return from === to;
}

export function summarizeNodeConfig(
  node: RecipeNode,
  nextCounter = 1
): string {
  const c = node.config || {};
  switch (node.kind) {
    case 'input_files':
      return 'PDF or images';
    case 'pdf_to_images': {
      const dpi = Number(c.dpi || 220);
      const fmt = String(c.format || 'jpg').toUpperCase();
      return `${dpi} DPI · ${fmt}`;
    }
    case 'images_to_pdf': {
      const fit = String(c.fitMode || 'original');
      if (fit === 'a4-contain') return 'A4 page fit';
      if (fit === 'letter-contain') return 'Letter page fit';
      return 'Match image size';
    }
    case 'pdf_merge':
      return 'Combines batch';
    case 'pdf_extract_pages':
      return `Pages: ${String(c.pages || '1-5')}`;
    case 'pdf_compress': {
      const p = String(c.preset || 'balanced');
      return p.charAt(0).toUpperCase() + p.slice(1);
    }
    case 'pdf_ocr':
      return c.skipTextPages === false ? 'Scan all pages' : 'Scanned pages only';
    case 'pdf_protect':
      return c.password ? 'AES-256 locked' : 'Set password';
    case 'pdf_unlock':
      return c.password ? 'Using password' : 'Remove restrictions';
    case 'pdf_to_docs':
      return 'Editable Solstice Doc';
    case 'output_save': {
      const pat = String(c.namePattern || '{name}');
      const preview = previewNamePattern(pat, nextCounter);
      return `Next: ${preview}`;
    }
    default:
      return '';
  }
}

export function previewNamePattern(pattern: string, counter: number): string {
  const clean = pattern.trim() || '{name}';
  const today = new Date().toISOString().slice(0, 10);
  return clean
    .replace(/\{counter:03\}/g, String(counter).padStart(3, '0'))
    .replace(/\{counter:02\}/g, String(counter).padStart(2, '0'))
    .replace(/\{counter\}/g, String(counter))
    .replace(/\{name\}/g, 'Document')
    .replace(/\{date\}/g, today);
}

export function createBlankRecipe(): RecipeDefinition {
  const now = Date.now();
  const id = `recipe_${now.toString(36)}`;
  return {
    id,
    name: 'Untitled Recipe',
    description: '',
    nodes: [
      { id: 'n_input', kind: 'input_files', x: 70, y: 170, config: {} },
      {
        id: 'n_output',
        kind: 'output_save',
        x: 640,
        y: 170,
        config: { namePattern: '{name}', destination: 'solstice', exportDir: '' },
      },
    ],
    edges: [],
    nextCounter: 1,
    runCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function orderedStepLabels(recipe: RecipeDefinition): string[] {
  const byId = new Map(recipe.nodes.map((n) => [n.id, n]));
  const start = recipe.nodes.find((n) => n.kind === 'input_files');
  if (!start) return recipe.nodes.map((n) => getNodeSpec(n.kind).label);

  const out: string[] = [];
  const seen = new Set<string>();
  let cur: RecipeNode | undefined = start;
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    out.push(getNodeSpec(cur.kind).label);
    const edge = recipe.edges.find((e) => e.fromNode === cur!.id);
    cur = edge ? byId.get(edge.toNode) : undefined;
  }
  return out;
}
