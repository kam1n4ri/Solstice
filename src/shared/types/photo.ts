export type PhotoToolId =
  | 'move'
  | 'marquee'
  | 'lasso'
  | 'wand'
  | 'crop'
  | 'eyedropper'
  | 'heal'
  | 'brush'
  | 'clone'
  | 'eraser'
  | 'gradient'
  | 'blur'
  | 'pen'
  | 'type'
  | 'shape'
  | 'ai'
  | 'hand'
  | 'zoom';

export type PhotoBlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'linear-dodge'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export interface CurvePoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface PhotoCurvesData {
  master: CurvePoint[];
  red: CurvePoint[];
  green: CurvePoint[];
  blue: CurvePoint[];
}

export interface PhotoAdjustmentParams {
  // Light
  exposure: number; // -3..3 EV
  brightness: number; // -100..100
  contrast: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  // Levels
  levelsBlack: number; // 0..255
  levelsGamma: number; // 0.1..5.0 (default 1.0)
  levelsWhite: number; // 0..255
  // Curves
  curves: PhotoCurvesData;
  // Color
  temperature: number; // -100..100
  tint: number; // -100..100
  vibrance: number; // -100..100
  saturation: number; // -100..100
  hue: number; // -180..180
  blackAndWhite: boolean;
  // Detail / Effects
  blur: number; // 0..40 px
  sharpen: number; // 0..100
  vignette: number; // 0..100
}

export type PhotoAdjustmentKind =
  | 'curves'
  | 'levels'
  | 'exposure'
  | 'hsl'
  | 'color-balance'
  | 'bw'
  | 'blur'
  | 'sharpen'
  | 'vignette';

export interface PhotoActiveEffectEntry {
  kind: PhotoAdjustmentKind;
  enabled: boolean;
}

export interface PhotoLayerMask {
  enabled: boolean;
  inverted: boolean;
  shape: 'full' | 'rect' | 'ellipse' | 'linear-gradient' | 'painted';
  x: number; // normalized 0..1 of canvas
  y: number;
  width: number;
  height: number;
  feather: number; // 0..100
  /** Immutable lossless PNG mask asset ID when shape === 'painted' */
  assetId?: string;
}

export interface PhotoLayerTransform {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  flipX: boolean;
  flipY: boolean;
}

export type PhotoLayerKind = 'image' | 'solid' | 'text' | 'shape' | 'gradient' | 'adjustment' | 'group';

export interface PhotoTextStyle {
  text: string;
  fontFamily: string;
  fontWeight: number; // 400, 500, 600, 700
  italic: boolean;
  fontSize: number; // document px
  lineHeight: number; // multiplier e.g. 1.2
  letterSpacing: number; // px
  align: 'left' | 'center' | 'right';
  color: string;
}

export type PhotoShapeKind = 'rect' | 'ellipse' | 'polygon' | 'line' | 'path';

export interface PhotoBezierPoint {
  x: number; // normalized 0..1 inside shape box (or doc coords while drafting)
  y: number;
  inX: number;
  inY: number;
  outX: number;
  outY: number;
}

export interface PhotoShapeData {
  shapeKind: PhotoShapeKind;
  fillColor: string;
  fillEnabled: boolean;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
  sides: number; // for polygon (3..12)
  pathPoints?: PhotoBezierPoint[];
  closed?: boolean;
}

export interface PhotoGradientStop {
  offset: number; // 0..1
  color: string;
  opacity: number; // 0..1
}

export interface PhotoGradientData {
  gradientKind: 'linear' | 'radial';
  angle: number; // degrees for linear
  stops: PhotoGradientStop[];
}

export interface PhotoLayerEffects {
  dropShadow?: {
    enabled: boolean;
    color: string;
    opacity: number; // 0..100
    blur: number; // 0..120 px
    offsetX: number;
    offsetY: number;
  };
  outerGlow?: {
    enabled: boolean;
    color: string;
    opacity: number; // 0..100
    blur: number; // 0..120 px
  };
  stroke?: {
    enabled: boolean;
    color: string;
    width: number; // 1..60 px
    opacity: number; // 0..100
  };
}

export interface PhotoLayer {
  id: string;
  name: string;
  kind: PhotoLayerKind;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..100
  blendMode: PhotoBlendMode;
  parentId: string | null;
  expanded?: boolean; // for group folders
  // Image layer fields
  assetId?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  // Solid fill layer fields
  fillColor?: string;
  // Text / Shape / Gradient fields (Wave 2A)
  textData?: PhotoTextStyle;
  shapeData?: PhotoShapeData;
  gradientData?: PhotoGradientData;
  // Non-destructive Layer Effects (fx)
  effects?: PhotoLayerEffects;
  // Transform (image, solid, text, shape, gradient layers)
  transform: PhotoLayerTransform;
  // Non-destructive mask
  mask?: PhotoLayerMask | null;
  // Adjustment & per-layer modular effect stack
  adjustmentKind?: PhotoAdjustmentKind;
  adjustments?: PhotoAdjustmentParams;
  effectStack?: PhotoActiveEffectEntry[];
}

export interface PhotoDocument {
  version: 1;
  id: string;
  title: string;
  filePath?: string;
  width: number;
  height: number;
  dpi: number;
  background: 'transparent' | 'white' | 'black' | 'custom';
  backgroundColor?: string;
  layers: PhotoLayer[];
  selectedLayerId: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface PhotoAssetInfo {
  assetId: string;
  width: number;
  height: number;
  mime: string;
  byteSize: number;
  fileName: string;
}

export interface PhotoOpenResult {
  success: boolean;
  canceled?: boolean;
  kind?: 'project' | 'image';
  filePath?: string;
  fileName?: string;
  projectJson?: string;
  asset?: PhotoAssetInfo;
  error?: string;
}

export interface PhotoSaveResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  canceled?: boolean;
  error?: string;
}

export interface PhotoRecentItem {
  filePath: string;
  fileName: string;
  fileSize: number;
  lastModified: number;
  width?: number;
  height?: number;
  previewDataUrl?: string;
}

export type PhotoExportFormat = 'png' | 'jpg' | 'webp' | 'tiff';
