import {
  PhotoAdjustments,
  PhotoBlendMode,
  PhotoImageLayer,
  PhotoPaintLayer,
  PhotoProject,
  PhotoShapeLayer,
  PhotoTextLayer,
} from './photoTypes';

export const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  temperature: 0,
  hue: 0,
  sepia: 0,
  blur: 0,
  vignette: 0,
};

export interface PhotoFilterPreset {
  id: string;
  name: string;
  swatch: string;
  adjustments: PhotoAdjustments;
}

export const FILTER_PRESETS: PhotoFilterPreset[] = [
  { id: 'normal', name: 'Natural', swatch: '#a1a1aa', adjustments: { ...DEFAULT_ADJUSTMENTS } },
  {
    id: 'velvet',
    name: 'Velvet Film',
    swatch: '#d8b4fe',
    adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 112, saturation: 92, temperature: 10, sepia: 14, vignette: 24 },
  },
  {
    id: 'crisp',
    name: 'Crisp Studio',
    swatch: '#93c5fd',
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 104, contrast: 116, saturation: 114 },
  },
  {
    id: 'rosewood',
    name: 'Warm Dusk',
    swatch: '#f9a8d4',
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 102, contrast: 108, saturation: 108, temperature: 22 },
  },
  {
    id: 'nordic',
    name: 'Cool Mist',
    swatch: '#a5f3fc',
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 103, contrast: 106, saturation: 88, temperature: -20 },
  },
  {
    id: 'mono',
    name: 'Silver B&W',
    swatch: '#52525b',
    adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 120, saturation: 0, vignette: 18 },
  },
];

export const BLEND_MODES: Array<{ id: PhotoBlendMode; label: string }> = [
  { id: 'source-over', label: 'Normal' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'screen', label: 'Screen' },
  { id: 'overlay', label: 'Overlay' },
  { id: 'soft-light', label: 'Soft Light' },
  { id: 'darken', label: 'Darken' },
  { id: 'lighten', label: 'Lighten' },
];

export interface CanvasPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  background: string;
  hint: string;
}

export const CANVAS_PRESETS: CanvasPreset[] = [
  { id: 'hd', label: 'Widescreen', width: 1920, height: 1080, background: '#ffffff', hint: '1920 × 1080' },
  { id: 'square', label: 'Square Post', width: 1080, height: 1080, background: '#ffffff', hint: '1080 × 1080' },
  { id: 'portrait', label: 'Portrait 4:5', width: 1080, height: 1350, background: '#faf8f5', hint: '1080 × 1350' },
  { id: 'editorial', label: 'Editorial 3:2', width: 1600, height: 1066, background: '#ffffff', hint: '1600 × 1066' },
  { id: 'transparent', label: 'Transparent', width: 1280, height: 960, background: 'transparent', hint: '1280 × 960' },
];

export function uid(prefix = 'layer'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createImageLayer(
  name: string,
  src: string,
  width: number,
  height: number,
  x = 0,
  y = 0
): PhotoImageLayer {
  return {
    id: uid('img'),
    kind: 'image',
    name,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'source-over',
    x,
    y,
    width,
    height,
    naturalWidth: width,
    naturalHeight: height,
    rotation: 0,
    flipX: false,
    flipY: false,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    src,
  };
}

export function createPaintLayer(name: string, width: number, height: number): PhotoPaintLayer {
  return {
    id: uid('paint'),
    kind: 'paint',
    name,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'source-over',
    x: 0,
    y: 0,
    width,
    height,
    rotation: 0,
    flipX: false,
    flipY: false,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    rasterDataUrl: '',
  };
}

export function createTextLayer(
  canvasWidth: number,
  canvasHeight: number,
  text = 'Headline'
): PhotoTextLayer {
  const width = Math.min(480, Math.round(canvasWidth * 0.6));
  const height = 96;
  return {
    id: uid('txt'),
    kind: 'text',
    name: text.slice(0, 22) || 'Text',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'source-over',
    x: Math.round((canvasWidth - width) / 2),
    y: Math.round((canvasHeight - height) / 2),
    width,
    height,
    rotation: 0,
    flipX: false,
    flipY: false,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    text,
    fontFamily: 'Inter, sans-serif',
    fontSize: 52,
    fontWeight: 700,
    color: '#18181b',
    textAlign: 'center',
  };
}

export function createShapeLayer(
  canvasWidth: number,
  canvasHeight: number,
  shapeKind: PhotoShapeLayer['shapeKind'] = 'rect'
): PhotoShapeLayer {
  const width = shapeKind === 'line' ? 320 : shapeKind === 'pill' ? 240 : 200;
  const height = shapeKind === 'line' ? 8 : shapeKind === 'pill' ? 68 : 200;
  return {
    id: uid('shp'),
    kind: 'shape',
    name: shapeKind === 'circle' ? 'Circle' : shapeKind === 'pill' ? 'Pill' : shapeKind === 'line' ? 'Line' : 'Frame',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'source-over',
    x: Math.round((canvasWidth - width) / 2),
    y: Math.round((canvasHeight - height) / 2),
    width,
    height,
    rotation: 0,
    flipX: false,
    flipY: false,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    shapeKind,
    fillColor: '#a855f7',
    strokeColor: '#18181b',
    strokeWidth: 0,
    cornerRadius: shapeKind === 'rect' ? 20 : 0,
  };
}

export function createProjectFromImage(
  title: string,
  src: string,
  naturalWidth: number,
  naturalHeight: number
): PhotoProject {
  const w = Math.max(64, Math.min(4800, naturalWidth || 1200));
  const h = Math.max(64, Math.min(4800, naturalHeight || 800));
  return {
    version: 1,
    title,
    width: w,
    height: h,
    background: '#ffffff',
    cornerRadius: 0,
    layers: [createImageLayer(title, src, w, h, 0, 0)],
    updatedAt: Date.now(),
  };
}

export function createBlankProject(
  title: string,
  width: number,
  height: number,
  background = '#ffffff'
): PhotoProject {
  return {
    version: 1,
    title,
    width,
    height,
    background,
    cornerRadius: 0,
    layers: [createPaintLayer('Background Layer', width, height)],
    updatedAt: Date.now(),
  };
}
