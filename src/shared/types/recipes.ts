export type RecipeNodeKind =
  | 'input_files'
  | 'photo_ai_upscale'
  | 'image_stamp_logo'
  | 'image_convert'
  | 'pdf_to_images'
  | 'images_to_pdf'
  | 'pdf_merge'
  | 'pdf_extract_pages'
  | 'pdf_compress'
  | 'pdf_ocr'
  | 'pdf_protect'
  | 'pdf_unlock'
  | 'pdf_to_docs'
  | 'output_save';

export type RecipePortType = 'any' | 'pdf' | 'images' | 'doc';

export interface RecipeNode {
  id: string;
  kind: RecipeNodeKind;
  x: number;
  y: number;
  config: Record<string, unknown>;
}

export interface RecipeEdge {
  id: string;
  fromNode: string;
  toNode: string;
}

export interface RecipeDefinition {
  id: string;
  name: string;
  description: string;
  nodes: RecipeNode[];
  edges: RecipeEdge[];
  nextCounter: number;
  runCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface RecipeProgressEvent {
  runId: string;
  nodeId: string;
  status: 'running' | 'done' | 'error' | 'canceled' | string;
  detail: string;
  itemIndex: number;
  itemTotal: number;
  percent?: number;
}

export interface RecipeRunOutput {
  filePath: string;
  fileName: string;
  tool: 'pdf' | 'docs' | 'photo' | 'folder' | string;
  fileSize: number;
  exportedPath?: string;
}

export interface RecipeRunResult {
  success: boolean;
  outputs: RecipeRunOutput[];
  nextCounter: number;
  canceled?: boolean;
  error?: string | null;
}

export interface RecipeLogoInfo {
  logoId: string;
  fileName: string;
  width: number;
  height: number;
  hasTransparency: boolean;
  previewDataUrl: string;
  bgMethod?: 'ai' | 'solid' | string | null;
}

export interface RecipeSampleImageInfo {
  previewDataUrl: string;
  width: number;
  height: number;
  fileName: string;
  imageCount: number;
}

export interface StampLogoPlacement {
  anchorX: 'left' | 'center' | 'right';
  anchorY: 'top' | 'center' | 'bottom';
  offsetXPercent: number;
  offsetYPercent: number;
  sizePercent: number;
  opacity: number;
}
