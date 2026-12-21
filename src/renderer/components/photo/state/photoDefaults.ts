import {
  PhotoAdjustmentKind,
  PhotoAdjustmentParams,
  PhotoAssetInfo,
  PhotoBlendMode,
  PhotoDocument,
  PhotoGradientData,
  PhotoLayer,
  PhotoLayerEffects,
  PhotoLayerMask,
  PhotoShapeData,
  PhotoShapeKind,
  PhotoTextStyle,
} from '@shared/types/photo';
import { createDefaultCurves } from '../engine/photoCurvesLut';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultAdjustments(): PhotoAdjustmentParams {
  return {
    exposure: 0,
    brightness: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    levelsBlack: 0,
    levelsGamma: 1.0,
    levelsWhite: 255,
    curves: createDefaultCurves(),
    temperature: 0,
    tint: 0,
    vibrance: 0,
    saturation: 0,
    hue: 0,
    blackAndWhite: false,
    blur: 0,
    sharpen: 0,
    vignette: 0,
  };
}

export function createDefaultMask(shape: PhotoLayerMask['shape'] = 'rect'): PhotoLayerMask {
  return {
    enabled: true,
    inverted: false,
    shape,
    x: 0.1,
    y: 0.1,
    width: 0.8,
    height: 0.8,
    feather: 8,
  };
}

export function createImageLayer(
  asset: PhotoAssetInfo,
  docWidth: number,
  docHeight: number,
  name?: string
): PhotoLayer {
  const x = Math.round((docWidth - asset.width) * 0.5);
  const y = Math.round((docHeight - asset.height) * 0.5);
  return {
    id: makeId('layer'),
    name: name || asset.fileName.replace(/\.[^.]+$/, '') || 'Image',
    kind: 'image',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    parentId: null,
    assetId: asset.assetId,
    naturalWidth: asset.width,
    naturalHeight: asset.height,
    transform: {
      x,
      y,
      width: asset.width,
      height: asset.height,
      rotation: 0,
      flipX: false,
      flipY: false,
    },
    mask: null,
  };
}

export function createSolidLayer(
  docWidth: number,
  docHeight: number,
  fillColor = '#8f74c9',
  name = 'Color Fill'
): PhotoLayer {
  return {
    id: makeId('solid'),
    name,
    kind: 'solid',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    parentId: null,
    fillColor,
    transform: {
      x: 0,
      y: 0,
      width: docWidth,
      height: docHeight,
      rotation: 0,
      flipX: false,
      flipY: false,
    },
    mask: null,
  };
}

const ADJ_LABELS: Record<PhotoAdjustmentKind, string> = {
  curves: 'Curves',
  levels: 'Levels',
  exposure: 'Exposure & Light',
  hsl: 'Hue & Saturation',
  'color-balance': 'Color Balance',
  bw: 'Black & White',
  blur: 'Gaussian Blur',
  sharpen: 'Sharpen',
  vignette: 'Vignette',
};

/**
 * Creates a clean, empty Adjustment Layer by default (After Effects style) that affects
 * every layer stacked underneath it. Pass an optional `kind` to pre-populate one effect.
 */
export function createAdjustmentLayer(kind?: PhotoAdjustmentKind): PhotoLayer {
  const adjustments = createDefaultAdjustments();
  if (kind === 'bw') adjustments.blackAndWhite = true;
  if (kind === 'blur') adjustments.blur = 4;
  if (kind === 'vignette') adjustments.vignette = 30;
  if (kind === 'sharpen') adjustments.sharpen = 25;
  return {
    id: makeId('adj'),
    name: kind ? ADJ_LABELS[kind] : 'Adjustment Layer',
    kind: 'adjustment',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    parentId: null,
    adjustmentKind: kind,
    effectStack: kind ? [{ kind, enabled: true }] : [],
    adjustments,
    transform: { x: 0, y: 0, width: 0, height: 0, rotation: 0, flipX: false, flipY: false },
  };
}

export function createDefaultEffects(): PhotoLayerEffects {
  return {
    dropShadow: {
      enabled: false,
      color: '#000000',
      opacity: 55,
      blur: 18,
      offsetX: 0,
      offsetY: 8,
    },
    outerGlow: {
      enabled: false,
      color: '#f7d683',
      opacity: 65,
      blur: 28,
    },
    stroke: {
      enabled: false,
      color: '#ffffff',
      width: 4,
      opacity: 100,
    },
  };
}

export function createTextLayer(
  docWidth: number,
  docHeight: number,
  opts?: Partial<PhotoTextStyle> & { x?: number; y?: number }
): PhotoLayer {
  const fontSize = opts?.fontSize ?? Math.max(36, Math.min(180, Math.round(docWidth * 0.055)));
  const text = opts?.text ?? 'New Text';
  const width = Math.max(180, Math.round(fontSize * Math.max(4.5, text.length * 0.68)));
  const height = Math.max(56, Math.round(fontSize * 1.45));
  const x = opts?.x !== undefined ? Math.round(opts.x) : Math.round((docWidth - width) * 0.5);
  const y = opts?.y !== undefined ? Math.round(opts.y) : Math.round((docHeight - height) * 0.45);
  return {
    id: makeId('text'),
    name: text.split('\n')[0].slice(0, 28) || 'Text Layer',
    kind: 'text',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    parentId: null,
    textData: {
      text,
      fontFamily: opts?.fontFamily ?? 'Inter',
      fontWeight: opts?.fontWeight ?? 600,
      italic: opts?.italic ?? false,
      fontSize,
      lineHeight: opts?.lineHeight ?? 1.2,
      letterSpacing: opts?.letterSpacing ?? 0,
      align: opts?.align ?? 'left',
      color: opts?.color ?? '#f4f4f6',
    },
    transform: { x, y, width, height, rotation: 0, flipX: false, flipY: false },
    mask: null,
  };
}

export function createShapeLayer(
  shapeKind: PhotoShapeKind,
  bounds: { x: number; y: number; width: number; height: number },
  style?: Partial<PhotoShapeData>
): PhotoLayer {
  const labelMap: Record<PhotoShapeKind, string> = {
    rect: 'Rectangle',
    ellipse: 'Ellipse',
    polygon: 'Polygon',
    line: 'Line',
    path: 'Pen Path',
  };
  return {
    id: makeId('shape'),
    name: labelMap[shapeKind],
    kind: 'shape',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    parentId: null,
    shapeData: {
      shapeKind,
      fillColor: style?.fillColor ?? '#8f74c9',
      fillEnabled: style?.fillEnabled ?? shapeKind !== 'line',
      strokeColor: style?.strokeColor ?? '#f4f4f6',
      strokeWidth: style?.strokeWidth ?? (shapeKind === 'line' ? 6 : 0),
      cornerRadius: style?.cornerRadius ?? (shapeKind === 'rect' ? 12 : 0),
      sides: style?.sides ?? 6,
    },
    transform: {
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.max(4, Math.round(bounds.width)),
      height: Math.max(4, Math.round(bounds.height)),
      rotation: 0,
      flipX: false,
      flipY: false,
    },
    mask: null,
  };
}

export function createGradientLayer(
  docWidth: number,
  docHeight: number,
  data?: Partial<PhotoGradientData>
): PhotoLayer {
  return {
    id: makeId('grad'),
    name: data?.gradientKind === 'radial' ? 'Radial Gradient' : 'Linear Gradient',
    kind: 'gradient',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    parentId: null,
    gradientData: {
      gradientKind: data?.gradientKind ?? 'linear',
      angle: data?.angle ?? 180,
      stops: data?.stops ?? [
        { offset: 0, color: '#2b2448', opacity: 1 },
        { offset: 1, color: '#d4846a', opacity: 1 },
      ],
    },
    transform: { x: 0, y: 0, width: docWidth, height: docHeight, rotation: 0, flipX: false, flipY: false },
    mask: null,
  };
}

export function createGroupLayer(name = 'Group'): PhotoLayer {
  return {
    id: makeId('grp'),
    name,
    kind: 'group',
    visible: true,
    locked: false,
    opacity: 100,
    blendMode: 'normal',
    parentId: null,
    expanded: true,
    transform: { x: 0, y: 0, width: 0, height: 0, rotation: 0, flipX: false, flipY: false },
  };
}

export function createDocumentFromAsset(
  asset: PhotoAssetInfo,
  filePath?: string,
  fileName?: string
): PhotoDocument {
  const title = (fileName || asset.fileName).replace(/\.solphoto$/i, '').replace(/\.[^.]+$/, '') || 'Untitled';
  const baseLayer = createImageLayer(asset, asset.width, asset.height, title);
  const now = Date.now();
  return {
    version: 1,
    id: makeId('doc'),
    title,
    filePath,
    width: asset.width,
    height: asset.height,
    dpi: 144,
    background: 'transparent',
    layers: [baseLayer],
    selectedLayerId: baseLayer.id,
    createdAt: now,
    updatedAt: now,
  };
}

export function createBlankDocument(opts: {
  title: string;
  width: number;
  height: number;
  dpi?: number;
  background: PhotoDocument['background'];
  backgroundColor?: string;
  filePath?: string;
}): PhotoDocument {
  const now = Date.now();
  return {
    version: 1,
    id: makeId('doc'),
    title: opts.title.trim() || 'Untitled',
    filePath: opts.filePath,
    width: Math.max(16, Math.round(opts.width)),
    height: Math.max(16, Math.round(opts.height)),
    dpi: opts.dpi || 144,
    background: opts.background,
    backgroundColor: opts.backgroundColor,
    layers: [],
    selectedLayerId: null,
    createdAt: now,
    updatedAt: now,
  };
}

export const BLEND_MODE_OPTIONS: Array<{ value: PhotoBlendMode; label: string; group?: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'darken', label: 'Darken', group: 'Darken' },
  { value: 'multiply', label: 'Multiply', group: 'Darken' },
  { value: 'color-burn', label: 'Color Burn', group: 'Darken' },
  { value: 'lighten', label: 'Lighten', group: 'Lighten' },
  { value: 'screen', label: 'Screen', group: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge', group: 'Lighten' },
  { value: 'linear-dodge', label: 'Linear Dodge (Add)', group: 'Lighten' },
  { value: 'overlay', label: 'Overlay', group: 'Contrast' },
  { value: 'soft-light', label: 'Soft Light', group: 'Contrast' },
  { value: 'hard-light', label: 'Hard Light', group: 'Contrast' },
  { value: 'difference', label: 'Difference', group: 'Invert' },
  { value: 'exclusion', label: 'Exclusion', group: 'Invert' },
  { value: 'hue', label: 'Hue', group: 'Component' },
  { value: 'saturation', label: 'Saturation', group: 'Component' },
  { value: 'color', label: 'Color', group: 'Component' },
  { value: 'luminosity', label: 'Luminosity', group: 'Component' },
];

export const CANVAS_PRESETS = [
  { label: 'Full HD (1920 × 1080)', width: 1920, height: 1080, dpi: 72 },
  { label: '4K UHD (3840 × 2160)', width: 3840, height: 2160, dpi: 144 },
  { label: 'Square (2048 × 2048)', width: 2048, height: 2048, dpi: 144 },
  { label: 'Portrait 4:5 (1600 × 2000)', width: 1600, height: 2000, dpi: 144 },
  { label: 'Desktop Wallpaper (2560 × 1440)', width: 2560, height: 1440, dpi: 144 },
  { label: 'A4 Print (2480 × 3508)', width: 2480, height: 3508, dpi: 300 },
];
