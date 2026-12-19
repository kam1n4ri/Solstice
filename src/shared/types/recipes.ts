export type RecipeNodeKind =
  | 'input_files'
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
  status: 'running' | 'done' | 'error' | string;
  detail: string;
  itemIndex: number;
  itemTotal: number;
}

export interface RecipeRunOutput {
  filePath: string;
  fileName: string;
  tool: 'pdf' | 'docs' | 'folder' | string;
  fileSize: number;
  exportedPath?: string;
}

export interface RecipeRunResult {
  success: boolean;
  outputs: RecipeRunOutput[];
  nextCounter: number;
  error?: string | null;
}
