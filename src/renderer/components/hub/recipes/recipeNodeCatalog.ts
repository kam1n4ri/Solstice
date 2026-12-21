import {
  RecipeDefinition,
  RecipeNode,
  RecipeNodeKind,
  RecipePortType,
} from '@shared/types/recipes';

export type RecipeNodeGroup = 'photo' | 'convert' | 'pdf' | 'io';

export interface RecipeNodeSpec {
  kind: RecipeNodeKind;
  label: string;
  shortDesc: string;
  group: RecipeNodeGroup;
  inputPort: RecipePortType | null;
  outputPort: RecipePortType | null;
  defaultConfig: Record<string, unknown>;
}

export const RECIPE_NODE_GROUPS: Array<{ id: RecipeNodeGroup; title: string }> = [
  { id: 'photo', title: 'Photo & AI' },
  { id: 'convert', title: 'Convert' },
  { id: 'pdf', title: 'PDF' },
  { id: 'io', title: 'Input & Output' },
];

export const RECIPE_NODE_SPECS: RecipeNodeSpec[] = [
  {
    kind: 'input_files',
    label: 'Input Files',
    shortDesc: 'Drop or pick files or a whole folder',
    group: 'io',
    inputPort: null,
    outputPort: 'any',
    defaultConfig: {},
  },
  {
    kind: 'photo_ai_upscale',
    label: 'AI Upscale',
    shortDesc: 'Upscale photos or art with Real-ESRGAN or Waifu2x',
    group: 'photo',
    inputPort: 'images',
    outputPort: 'images',
    defaultConfig: { engine: 'realesrgan', scale: 2, denoise: 1 },
  },
  {
    kind: 'image_stamp_logo',
    label: 'Stamp Logo',
    shortDesc: 'Place your transparent logo at an exact spot on every image',
    group: 'photo',
    inputPort: 'images',
    outputPort: 'images',
    defaultConfig: {
      logoId: '',
      originalLogoId: '',
      logoName: '',
      anchor: 'bottom-right',
      anchorX: 'right',
      anchorY: 'bottom',
      offsetXPercent: 3,
      offsetYPercent: 2,
      sizePercent: 12,
      marginPercent: 3,
      opacity: 100,
      confirmOnRun: true,
    },
  },
  {
    kind: 'image_convert',
    label: 'Convert & Resize',
    shortDesc: 'Convert images to PNG, JPG, WebP, or TIFF and optionally resize',
    group: 'convert',
    inputPort: 'images',
    outputPort: 'images',
    defaultConfig: { format: 'png', quality: 92, resizeMode: 'original', maxDim: 2048 },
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
    shortDesc: 'Smart naming, counter, and save folder',
    group: 'io',
    inputPort: 'any',
    outputPort: null,
    defaultConfig: {
      namePattern: '{name}',
      destination: 'solstice',
      exportDir: '',
      imageFolderMode: 'subfolder',
    },
  },
];

export function getNodeSpec(kind: RecipeNodeKind): RecipeNodeSpec {
  return (
    RECIPE_NODE_SPECS.find((s) => s.kind === kind) ?? RECIPE_NODE_SPECS[0]
  );
}

/** Subtle matte studio-tinted icon well classes (follows DESIGN_SYSTEM.md: soft stage tints only, zero bright chrome). */
export function getGroupIconWellClass(group: RecipeNodeGroup): string {
  switch (group) {
    case 'photo':
      return 'bg-[#f5effd] text-[#5e4696] dark:bg-[#2d263b] dark:text-[#c7b5f0]';
    case 'pdf':
      return 'bg-[#fdf0f3] text-[#8d455c] dark:bg-[#342329] dark:text-[#e4b3c2]';
    case 'convert':
      return 'bg-[#edf4fd] text-[#3b5b8a] dark:bg-[#232b38] dark:text-[#b4ccef]';
    default:
      return 'bg-[#f3f5f8] text-[#141416] dark:bg-[#32323a] dark:text-[#e8e8f0]';
  }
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

export function getCompatibleNextSpecs(
  fromKind: RecipeNodeKind,
  existingNodes: RecipeNode[]
): RecipeNodeSpec[] {
  const hasInput = existingNodes.some((n) => n.kind === 'input_files');
  const hasOutput = existingNodes.some((n) => n.kind === 'output_save');
  return RECIPE_NODE_SPECS.filter((spec) => {
    if (spec.kind === 'input_files' && hasInput) return false;
    if (spec.kind === 'output_save' && hasOutput) return false;
    return canConnectNodeKinds(fromKind, spec.kind);
  });
}

export function getCompatibleSpliceSpecs(
  fromKind: RecipeNodeKind,
  toKind: RecipeNodeKind,
  existingNodes: RecipeNode[]
): RecipeNodeSpec[] {
  const hasInput = existingNodes.some((n) => n.kind === 'input_files');
  const hasOutput = existingNodes.some((n) => n.kind === 'output_save');
  return RECIPE_NODE_SPECS.filter((spec) => {
    if (spec.kind === 'input_files' && hasInput) return false;
    if (spec.kind === 'output_save' && hasOutput) return false;
    return canConnectNodeKinds(fromKind, spec.kind) && canConnectNodeKinds(spec.kind, toKind);
  });
}

export function summarizeNodeConfig(
  node: RecipeNode,
  nextCounter = 1
): string {
  const c = node.config || {};
  switch (node.kind) {
    case 'input_files':
      return 'Files or folder';
    case 'photo_ai_upscale': {
      const eng = String(c.engine || 'realesrgan');
      const scale = Number(c.scale || 2);
      const label = eng.startsWith('waifu2x') ? 'Waifu2x' : 'Real-ESRGAN';
      return scale === 1 ? `${label} · 1× Denoise` : `${label} · ${scale}×`;
    }
    case 'image_stamp_logo': {
      if (!c.logoId) return 'Choose logo';
      if (c.confirmOnRun) return 'Place on 1st image';
      const ax = String(c.anchorX || 'right');
      const ay = String(c.anchorY || 'bottom');
      const size = Math.round(Number(c.sizePercent || 12));
      const label =
        ax === 'center' && ay === 'center'
          ? 'Center'
          : `${ay.charAt(0).toUpperCase()}${ay.slice(1)}-${ax}`;
      return `${label} · ${size}%`;
    }
    case 'image_convert': {
      const fmt = String(c.format || 'png').toUpperCase();
      const resizeMode = String(c.resizeMode || 'original');
      const maxDim = Number(c.maxDim || 2048);
      return resizeMode === 'max' ? `${fmt} · Max ${maxDim}px` : `${fmt} · Full size`;
    }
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

export function previewNamePattern(
  pattern: string,
  counter: number,
  sampleName = 'Photo'
): string {
  const clean = pattern.trim() || '{name}';
  const today = new Date().toISOString().slice(0, 10);
  return clean
    .replace(/\{counter:03\}/g, String(counter).padStart(3, '0'))
    .replace(/\{counter:02\}/g, String(counter).padStart(2, '0'))
    .replace(/\{counter\}/g, String(counter))
    .replace(/\{name\}/g, sampleName)
    .replace(/\{date\}/g, today);
}

export function previewBatchNames(pattern: string, counter: number): [string, string] {
  const usesCounter = pattern.includes('{counter');
  const first = previewNamePattern(pattern, counter, 'Sunset');
  const second = previewNamePattern(pattern, usesCounter ? counter + 1 : counter, 'Portrait');
  return [first, second];
}

export function createBlankRecipe(): RecipeDefinition {
  const now = Date.now();
  const id = `recipe_${now.toString(36)}`;
  return {
    id,
    name: 'Untitled Recipe',
    description: '',
    nodes: [
      { id: 'n_input', kind: 'input_files', x: 80, y: 180, config: {} },
      {
        id: 'n_output',
        kind: 'output_save',
        x: 420,
        y: 180,
        config: {
          namePattern: '{name}',
          destination: 'solstice',
          exportDir: '',
          imageFolderMode: 'subfolder',
        },
      },
    ],
    edges: [{ id: 'e_n_input_n_output', fromNode: 'n_input', toNode: 'n_output' }],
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
