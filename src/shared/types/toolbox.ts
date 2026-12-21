export interface VideoMetaInfo {
  filePath: string;
  fileName: string;
  fileSize: number;
  durationSec: number;
  width: number;
  height: number;
  ffmpegReady: boolean;
}

export interface DetectedLectureSlide {
  id: string;
  timestampSec: number;
  timestampLabel: string;
  imagePath: string;
  previewDataUrl: string;
}

export interface ExtractLecturePayload {
  videoPath: string;
  intervalSec: number;
  sensitivity: 'low' | 'balanced' | 'high';
  startSec?: number | null;
  endSec?: number | null;
}

export interface ExtractLectureResult {
  success: boolean;
  sessionDir?: string | null;
  slides: DetectedLectureSlide[];
  sampledFrames: number;
  error?: string | null;
}

export interface LectureProgressEvent {
  stage: string;
  detail: string;
  percent: number;
}

export interface NudgeSlideResult {
  path: string;
  sessionDir: string;
  timestampSec: number;
  timestampLabel: string;
  previewDataUrl: string;
}

export interface BuildLecturePdfPayload {
  imagePaths: string[];
  outputName: string;
  fitMode: 'original' | 'a4-contain' | 'letter-contain';
  makeSearchable: boolean;
}

export interface BuildLecturePdfResult {
  success: boolean;
  filePath?: string | null;
  fileName?: string | null;
  pageCount: number;
  fileSize: number;
  error?: string | null;
}

// ── Video Downloader (yt-dlp) & Toolbox History ──

export interface PlaylistEntryPreview {
  index: number;
  title: string;
  durationSec?: number | null;
}

export interface MediaUrlInfo {
  url: string;
  title: string;
  uploader?: string | null;
  durationSec?: number | null;
  thumbnailUrl?: string | null;
  extractor?: string | null;
  isPlaylist: boolean;
  playlistCount: number;
  entries: PlaylistEntryPreview[];
  availableHeights: number[];
  subtitleLangs: string[];
  ytdlpReady: boolean;
}

export interface DownloadMediaPayload {
  url: string;
  outputDir: string;
  mode: 'video' | 'audio';
  videoQuality: 'best' | '2160' | '1440' | '1080' | '720' | '480' | '360';
  videoFormat: 'mp4' | 'mkv' | 'webm';
  audioFormat: 'mp3' | 'm4a' | 'opus' | 'wav' | 'flac';
  audioQuality: '0' | '192K' | '128K';
  subtitleMode: 'none' | 'embed' | 'srt';
  subtitleLang: string;
  embedThumbnail: boolean;
  embedMetadata: boolean;
  skipSponsors: boolean;
  downloadPlaylist: boolean;
  playlistRange?: string | null;
  trimStart?: string | null;
  trimEnd?: string | null;
  cookiesBrowser?: string | null;
  titleHint?: string | null;
  thumbnailUrl?: string | null;
}

export interface DownloadProgressEvent {
  stage: string;
  detail: string;
  percent: number;
  speed?: string | null;
  eta?: string | null;
}

export interface ToolboxHistoryItem {
  id: string;
  toolId: 'video-downloader' | 'lecture-capture' | string;
  title: string;
  filePath: string;
  fileName: string;
  fileSize: number;
  formatLabel: string;
  sourceUrl?: string | null;
  thumbnailUrl?: string | null;
  createdAt: number;
  exists: boolean;
}

export interface DownloadMediaResult {
  success: boolean;
  files: ToolboxHistoryItem[];
  error?: string | null;
}

// ── Photo Downloader (gallery-dl) ──

export interface GalleryItemPreview {
  index: number;
  url: string;
  filename: string;
  extension?: string | null;
  width?: number | null;
  height?: number | null;
}

export interface GalleryUrlInfo {
  url: string;
  title: string;
  site?: string | null;
  author?: string | null;
  itemCount: number;
  hasMore: boolean;
  previewItems: GalleryItemPreview[];
}

export interface DownloadGalleryPayload {
  url: string;
  outputDir: string;
  outputFormat: 'original' | 'jpg' | 'png' | 'webp';
  createSubfolder: boolean;
  range?: string | null;
  writeMetadata: boolean;
  titleHint?: string | null;
  expectedCount?: number | null;
  thumbnailUrl?: string | null;
}

export interface GalleryProgressEvent {
  stage: string;
  detail: string;
  downloaded: number;
  percent: number;
}

export interface DownloadGalleryResult {
  success: boolean;
  savedDir?: string | null;
  fileCount: number;
  totalBytes: number;
  firstFilePath?: string | null;
  history_item?: ToolboxHistoryItem | null;
  error?: string | null;
}

// ── File Converter (Images, Video & Audio) ──

export type ConverterFileKind = 'image' | 'video' | 'audio';

export interface ConvertFileItem {
  path: string;
  fileName: string;
  ext: string;
  kind: ConverterFileKind;
  fileSize: number;
  width?: number | null;
  height?: number | null;
}

export interface RunFileConvertPayload {
  inputPaths: string[];
  outputDir: string;
  targetFormat: string;
  quality: number;
  maxDim?: number | null;
  createSubfolder: boolean;
}

export interface FileConvertProgressEvent {
  index: number;
  total: number;
  fileName: string;
  percent: number;
  detail: string;
}

export interface FileConvertResult {
  success: boolean;
  savedDir?: string | null;
  fileCount: number;
  totalBytes: number;
  firstFilePath?: string | null;
  outputKind: ConverterFileKind;
  canceled: boolean;
  history_item?: ToolboxHistoryItem | null;
  error?: string | null;
}
