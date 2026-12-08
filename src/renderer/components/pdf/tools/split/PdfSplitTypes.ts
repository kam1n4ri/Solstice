export type SplitMode = 'cuts' | 'custom' | 'every-page';

export interface SplitGroup {
  index: number;
  fromPage: number;
  toPage: number;
  label: string;
}

export interface SplitResultFile {
  filePath: string;
  fileName: string;
  pageCount: number;
  fileSize?: number;
  data?: Uint8Array;
}
