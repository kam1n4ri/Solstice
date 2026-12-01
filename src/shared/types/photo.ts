export interface PhotoOpenResult {
  success: boolean;
  filePath?: string;
  sourcePath?: string;
  title?: string;
  isProject?: boolean;
  projectJson?: string;
  imageDataUrl?: string;
  error?: string;
}

export interface PhotoPickImageResult {
  success: boolean;
  title?: string;
  imageDataUrl?: string;
  error?: string;
}

export interface PhotoAutoSavePayload {
  projectJson: string;
  title: string;
  currentPath?: string;
  sourcePath?: string;
}

export interface PhotoSaveResult {
  success: boolean;
  filePath?: string;
  title?: string;
  error?: string;
}

export interface PhotoExportPayload {
  title: string;
  format: 'png' | 'jpg' | 'webp' | 'solphoto';
  dataBase64: string;
}

export interface PhotoExportResult {
  success: boolean;
  filePath?: string;
  error?: string;
}
