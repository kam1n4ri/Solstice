export type PhotoToolId =
  | 'select'
  | 'crop'
  | 'brush'
  | 'eraser'
  | 'text'
  | 'shape'
  | 'eyedropper';

export type PhotoBlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'soft-light'
  | 'darken'
  | 'lighten';

export interface PhotoAdjustments {
  brightness: number; // 30..200 (default 100)
  contrast: number;   // 30..200 (default 100)
  saturation: number; // 0..200 (default 100)
  temperature: number;// -50..50 (default 0)
  hue: number;        // -180..180 (default 0)
  sepia: number;      // 0..100 (default 0)
  blur: number;       // 0..20 (default 0)
  vignette: number;   // 0..100 (default 0)
}

interface PhotoBaseLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..1
  blendMode: PhotoBlendMode;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  flipX: boolean;
  flipY: boolean;
  adjustments: PhotoAdjustments;
}

export interface PhotoImageLayer extends PhotoBaseLayer {
  kind: 'image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

export interface PhotoPaintLayer extends PhotoBaseLayer {
  kind: 'paint';
  rasterDataUrl: string;
}

export interface PhotoTextLayer extends PhotoBaseLayer {
  kind: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  textAlign: 'left' | 'center' | 'right';
}

export interface PhotoShapeLayer extends PhotoBaseLayer {
  kind: 'shape';
  shapeKind: 'rect' | 'circle' | 'pill' | 'line';
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
}

export type PhotoLayer =
  | PhotoImageLayer
  | PhotoPaintLayer
  | PhotoTextLayer
  | PhotoShapeLayer;

export interface PhotoProject {
  version: number;
  title: string;
  width: number;
  height: number;
  background: string; // 'transparent' | hex
  cornerRadius?: number;
  layers: PhotoLayer[];
  thumbnailDataUrl?: string;
  updatedAt: number;
}

export interface PhotoOpenPayload {
  title: string;
  filePath: string | null;
  sourcePath: string | null;
  project: PhotoProject;
}

export interface PhotoCropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhotoSnapGuide {
  axis: 'x' | 'y';
  position: number;
}
