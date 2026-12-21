import {
  ToolId,
  WindowOpenResult,
  WindowStateInfo,
  RecentFileRecord,
} from './common';
import {
  DocsOpenResult,
  DocsSavePayload,
  DocsSaveResult,
  DocsAutoSavePayload,
  DocsAutoSaveResult,
  DocsExportPayload,
  DocsExportResult,
} from './docs';
import {
  WhiteboardOpenResult,
  WhiteboardSavePayload,
  WhiteboardSaveResult,
  WhiteboardAutoSavePayload,
  WhiteboardAutoSaveResult,
  WhiteboardExportPayload,
  WhiteboardExportResult,
} from './whiteboard';
import {
  PdfOpenResult,
  PdfSavePayload,
  PdfSaveResult,
  PdfReadResult,
  PdfSelectFilesResult,
  PdfMergePayload,
  PdfMergeResult,
  PdfSplitPayload,
  PdfSplitResult,
  PdfOrganizePayload,
  PdfOrganizeResult,
  PdfConvertImagesPayload,
  PdfConvertImagesResult,
  PdfExportImagesPayload,
  PdfExportImagesResult,
  PdfWatermarkPayload,
  PdfWatermarkResult,
  PdfPageNumberPayload,
  PdfPageNumberResult,
  PdfProtectPayload,
  PdfProtectResult,
  PdfUnlockPayload,
  PdfUnlockResult,
  PdfCompressPayload,
  PdfCompressResult,
  PdfOcrPayload,
  PdfOcrResult,
  PdfRedactPayload,
  PdfRedactResult,
} from './pdf';
import {
  PhotoAssetInfo,
  PhotoExportFormat,
  PhotoOpenResult,
  PhotoRecentItem,
  PhotoSaveResult,
} from './photo';
import {
  PhotoAiActionResult,
  PhotoAiAssetResult,
  PhotoAiCapabilities,
  PhotoAiJobProgressEvent,
  PhotoAiModelProgressEvent,
  PhotoAiRembgModelId,
  PhotoAiRembgOutputMode,
  PhotoAiUpscaleEngine,
  PhotoAiUpscaleScale,
} from './photoAi';
import { InstalledFont } from './fonts';
import {
  RecipeDefinition,
  RecipeLogoInfo,
  RecipeProgressEvent,
  RecipeRunResult,
  RecipeSampleImageInfo,
} from './recipes';
import {
  BuildLecturePdfPayload,
  BuildLecturePdfResult,
  ConvertFileItem,
  DownloadGalleryPayload,
  DownloadGalleryResult,
  DownloadMediaPayload,
  DownloadMediaResult,
  DownloadProgressEvent,
  ExtractLecturePayload,
  ExtractLectureResult,
  FileConvertProgressEvent,
  FileConvertResult,
  GalleryProgressEvent,
  GalleryUrlInfo,
  LectureProgressEvent,
  MediaUrlInfo,
  NudgeSlideResult,
  RunFileConvertPayload,
  ToolboxHistoryItem,
  VideoMetaInfo,
} from './toolbox';

export interface FilePreviewResult {
  success: boolean;
  kind: 'docs' | 'pdf' | 'whiteboard' | 'photo' | 'unknown';
  format?: string;
  textTitle?: string;
  textLines?: string[];
  imageDataUrl?: string;
  whiteboardJson?: string;
  error?: string;
}

export interface SolsticeAPI {
  openToolWindow: (toolId: ToolId, initialPath?: string) => Promise<WindowOpenResult>;
  getActiveTools: () => Promise<ToolId[]>;
  onToolWindowStateChanged: (callback: (state: WindowStateInfo) => void) => () => void;
  getAppVersion: () => Promise<string>;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: (force?: boolean) => void;
  cancelClose?: () => void;

  // Native Docs File IPC
  docsOpenFile: (filePath?: string) => Promise<DocsOpenResult>;
  docsSaveFile: (payload: DocsSavePayload) => Promise<DocsSaveResult>;
  docsAutoSave?: (payload: DocsAutoSavePayload) => Promise<DocsAutoSaveResult>;
  docsExportFile: (payload: DocsExportPayload) => Promise<DocsExportResult>;
  revealInFolder?: (filePath: string) => Promise<boolean>;
  getDraftsPath?: () => Promise<string>;

  // Native Whiteboard File IPC
  whiteboardOpenFile?: (filePath?: string) => Promise<WhiteboardOpenResult>;
  whiteboardSaveFile?: (payload: WhiteboardSavePayload) => Promise<WhiteboardSaveResult>;
  whiteboardAutoSave?: (payload: WhiteboardAutoSavePayload) => Promise<WhiteboardAutoSaveResult>;
  whiteboardExportFile?: (payload: WhiteboardExportPayload) => Promise<WhiteboardExportResult>;
  getWhiteboardDraftsPath?: () => Promise<string>;

  // Native PDF File & Offline Tools IPC
  pdfOpenFile?: (filePath?: string) => Promise<PdfOpenResult>;
  pdfSaveFile?: (payload: PdfSavePayload) => Promise<PdfSaveResult>;
  pdfReadFile?: (filePath: string) => Promise<PdfReadResult>;
  pdfCreateWorkingCopy?: (payload: {
    sourcePath?: string;
    data?: Uint8Array | number[];
    fileName?: string;
  }) => Promise<PdfOpenResult>;
  pdfRenameFile?: (payload: {
    oldPath: string;
    newTitle: string;
  }) => Promise<{ success: boolean; newPath?: string; newFileName?: string; error?: string }>;
  pdfExportFile?: (payload: {
    data: Uint8Array | number[] | string;
    defaultName?: string;
  }) => Promise<PdfSaveResult>;
  pdfPrint?: () => Promise<{ success: boolean; error?: string }>;
  getPdfDirectory?: () => Promise<string>;
  pdfSelectFiles?: (options?: { multiple?: boolean; title?: string }) => Promise<PdfSelectFilesResult>;
  pdfSelectImages?: () => Promise<{ canceled: boolean; filePaths: string[] }>;
  pdfMerge?: (payload: PdfMergePayload) => Promise<PdfMergeResult>;
  pdfSplit?: (payload: PdfSplitPayload) => Promise<PdfSplitResult>;
  pdfSaveFilesToFolder?: (payload: {
    files: { fileName: string; data: Uint8Array | number[] }[];
  }) => Promise<{ success: boolean; canceled?: boolean; folderPath?: string; error?: string }>;
  pdfOrganize?: (payload: PdfOrganizePayload) => Promise<PdfOrganizeResult>;
  pdfConvertImages?: (payload: PdfConvertImagesPayload) => Promise<PdfConvertImagesResult>;
  pdfExportImages?: (payload: PdfExportImagesPayload) => Promise<PdfExportImagesResult>;
  pdfWatermark?: (payload: PdfWatermarkPayload) => Promise<PdfWatermarkResult>;
  pdfPageNumbers?: (payload: PdfPageNumberPayload) => Promise<PdfPageNumberResult>;
  pdfProtect?: (payload: PdfProtectPayload) => Promise<PdfProtectResult>;
  pdfUnlock?: (payload: PdfUnlockPayload) => Promise<PdfUnlockResult>;
  pdfCompress?: (payload: PdfCompressPayload) => Promise<PdfCompressResult>;
  pdfOcr?: (payload: PdfOcrPayload) => Promise<PdfOcrResult>;
  pdfRedact?: (payload: PdfRedactPayload) => Promise<PdfRedactResult>;

  // Hub Recent Files & Disk Management IPC
  getRecentFiles: () => Promise<RecentFileRecord[]>;
  getFilePreview?: (filePath: string) => Promise<FilePreviewResult>;
  onOpenFileRequested?: (callback: (filePath: string) => void) => () => void;
  removeRecentFile?: (filePath: string, deleteFromDisk?: boolean) => Promise<boolean>;
  deleteFile?: (filePath: string) => Promise<{ success: boolean; error?: string }>;

  // Unsaved changes & dirty state
  docsConfirmUnsaved?: () => Promise<'save' | 'dont-save' | 'cancel'>;
  docsSetDirty?: (isDirty: boolean) => void;
  whiteboardSetDirty?: (isDirty: boolean) => void;
  onSaveAndCloseRequested?: (callback: () => void) => () => void;

  // External browser navigation
  openExternalUrl?: (url: string) => Promise<boolean>;

  // Workspace storage info & folder shortcut
  getStorageInfo?: () => Promise<{
    rootPath: string;
    totalBytes: number;
    fileCount: number;
    categories?: Array<{ id: string; label: string; bytes: number; fileCount: number }>;
  }>;
  openSolsticeFolder?: () => Promise<boolean>;

  // Suite-Wide Font Asset Management
  getInstalledFonts?: () => Promise<InstalledFont[]>;
  downloadGoogleFont?: (payload: {
    name: string;
    category: string;
  }) => Promise<{ success: boolean; font?: InstalledFont; error?: string }>;
  importLocalFont?: () => Promise<{
    success: boolean;
    font?: InstalledFont;
    canceled?: boolean;
    error?: string;
  }>;
  deleteInstalledFont?: (fontId: string) => Promise<{ success: boolean; error?: string }>;
  onFontsUpdated?: (callback: (fonts: InstalledFont[]) => void) => () => void;

  // Solstice Recipes IPC
  recipesList?: () => Promise<RecipeDefinition[]>;
  recipesSave?: (recipe: RecipeDefinition) => Promise<RecipeDefinition[]>;
  recipesDelete?: (recipeId: string) => Promise<RecipeDefinition[]>;
  recipesPickInputFiles?: () => Promise<string[]>;
  recipesPickInputFolder?: () => Promise<string | null>;
  recipesPickExportFolder?: () => Promise<string | null>;
  recipesPickLogo?: () => Promise<RecipeLogoInfo | null>;
  recipesReadLogoPreview?: (logoId: string, fileName?: string) => Promise<RecipeLogoInfo | null>;
  recipesRemoveLogoBg?: (logoId: string, fileName?: string) => Promise<RecipeLogoInfo | null>;
  recipesReadSampleImage?: (inputPaths: string[]) => Promise<RecipeSampleImageInfo | null>;
  recipesPickSampleImage?: () => Promise<RecipeSampleImageInfo | null>;
  recipesCancelRun?: () => Promise<boolean>;
  recipesRun?: (
    recipe: RecipeDefinition,
    inputPaths: string[],
    runId: string
  ) => Promise<RecipeRunResult>;
  onRecipeProgress?: (callback: (payload: RecipeProgressEvent) => void) => () => void;

  // Solstice Toolbox IPC
  toolboxPickVideo?: () => Promise<string | null>;
  toolboxProbeVideo?: (videoPath: string) => Promise<VideoMetaInfo>;
  toolboxExtractLectureSlides?: (payload: ExtractLecturePayload) => Promise<ExtractLectureResult>;
  toolboxCancelLectureScan?: () => Promise<boolean>;
  toolboxPreviewVideoFrame?: (videoPath: string, timestampSec: number) => Promise<string>;
  toolboxNudgeSlideFrame?: (
    videoPath: string,
    sessionDir: string | null,
    timestampSec: number
  ) => Promise<NudgeSlideResult>;
  toolboxReadSlideFull?: (imagePath: string) => Promise<string>;
  toolboxBuildLecturePdf?: (payload: BuildLecturePdfPayload) => Promise<BuildLecturePdfResult>;
  onLectureCaptureProgress?: (callback: (payload: LectureProgressEvent) => void) => () => void;
  toolboxDefaultDownloadDir?: () => Promise<string>;
  toolboxPickDownloadFolder?: (currentDir?: string | null) => Promise<string | null>;
  toolboxProbeMediaUrl?: (url: string) => Promise<MediaUrlInfo>;
  toolboxDownloadMedia?: (payload: DownloadMediaPayload) => Promise<DownloadMediaResult>;
  toolboxCancelMediaDownload?: () => Promise<boolean>;
  onYtdlpDownloadProgress?: (callback: (payload: DownloadProgressEvent) => void) => () => void;
  toolboxHistoryList?: () => Promise<ToolboxHistoryItem[]>;
  toolboxHistoryRemove?: (id: string) => Promise<ToolboxHistoryItem[]>;
  toolboxHistoryClear?: () => Promise<boolean>;
  toolboxOpenOutputFile?: (filePath: string) => Promise<void>;
  toolboxProbeGalleryUrl?: (url: string) => Promise<GalleryUrlInfo>;
  toolboxDownloadGallery?: (payload: DownloadGalleryPayload) => Promise<DownloadGalleryResult>;
  toolboxCancelGalleryDownload?: () => Promise<boolean>;
  onGalleryDownloadProgress?: (callback: (payload: GalleryProgressEvent) => void) => () => void;
  toolboxPickConvertFiles?: () => Promise<string[]>;
  toolboxPickConvertFolder?: () => Promise<string | null>;
  toolboxInspectConvertFiles?: (paths: string[]) => Promise<ConvertFileItem[]>;
  toolboxRunFileConvert?: (payload: RunFileConvertPayload) => Promise<FileConvertResult>;
  toolboxCancelFileConvert?: () => Promise<boolean>;
  onFileConvertProgress?: (callback: (payload: FileConvertProgressEvent) => void) => () => void;
  // Solstice Photo Native IPC
  photoPickImageFiles?: (multiple?: boolean) => Promise<string[]>;
  photoOpenFile?: (filePath?: string) => Promise<PhotoOpenResult>;
  photoImportLayerImage?: (filePath?: string) => Promise<PhotoAssetInfo | null>;
  photoReadAssetRaw?: (assetId: string) => Promise<Uint8Array>;
  photoSaveAssetRaw?: (assetId: string, bytes: Uint8Array) => Promise<string | null>;
  photoSaveRgbaAssetRaw?: (
    assetId: string,
    rgba: Uint8Array,
    width: number,
    height: number
  ) => Promise<string | null>;
  photoCreateProject?: (title: string, projectJson: string) => Promise<PhotoSaveResult>;
  photoSaveProject?: (
    filePath: string,
    projectJson: string,
    previewBase64?: string
  ) => Promise<PhotoSaveResult>;
  photoListRecent?: () => Promise<PhotoRecentItem[]>;
  photoRenameProject?: (oldPath: string, newTitle: string) => Promise<PhotoSaveResult>;
  photoExportAsset?: (payload: {
    assetId: string;
    format: PhotoExportFormat;
    quality: number;
    defaultName: string;
  }) => Promise<PhotoSaveResult>;
  photoExportRgbaRaw?: (payload: {
    rgba: Uint8Array;
    width: number;
    height: number;
    format: PhotoExportFormat;
    quality: number;
    defaultName: string;
  }) => Promise<PhotoSaveResult>;
  // Solstice Photo Local AI IPC
  photoAiGetCapabilities?: () => Promise<PhotoAiCapabilities>;
  photoAiDownloadModel?: (modelId: string) => Promise<PhotoAiActionResult>;
  photoAiCancelDownload?: (modelId: string) => Promise<void>;
  photoAiCancelJob?: () => Promise<void>;
  photoAiDiscardAsset?: (assetId: string) => Promise<void>;
  photoAiDeleteModel?: (modelId: string) => Promise<PhotoAiActionResult>;
  photoAiOnModelProgress?: (callback: (event: PhotoAiModelProgressEvent) => void) => () => void;
  photoAiOnJobProgress?: (callback: (event: PhotoAiJobProgressEvent) => void) => () => void;
  photoAiUpscaleAsset?: (payload: {
    assetId: string;
    engine: PhotoAiUpscaleEngine;
    scale: PhotoAiUpscaleScale;
    denoise?: number;
  }) => Promise<PhotoAiAssetResult>;
  photoAiUpscaleRgbaRaw?: (payload: {
    rgba: Uint8Array;
    width: number;
    height: number;
    engine: PhotoAiUpscaleEngine;
    scale: PhotoAiUpscaleScale;
    denoise?: number;
  }) => Promise<PhotoAiAssetResult>;
  photoAiRemoveBgAsset?: (payload: {
    assetId: string;
    modelId: PhotoAiRembgModelId;
    outputMode: PhotoAiRembgOutputMode;
  }) => Promise<PhotoAiAssetResult>;
  photoAiRemoveBgRgbaRaw?: (payload: {
    rgba: Uint8Array;
    width: number;
    height: number;
    modelId: PhotoAiRembgModelId;
    outputMode: PhotoAiRembgOutputMode;
  }) => Promise<PhotoAiAssetResult>;
}

declare global {
  interface Window {
    solsticeAPI?: SolsticeAPI;
  }
}
