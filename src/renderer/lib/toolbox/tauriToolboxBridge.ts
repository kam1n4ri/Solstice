import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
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
} from '@shared/types/toolbox';

export const tauriToolboxBridge = {
  toolboxPickVideo: async (): Promise<string | null> => {
    try {
      return await invoke<string | null>('toolbox_pick_video');
    } catch {
      return null;
    }
  },

  toolboxProbeVideo: async (videoPath: string): Promise<VideoMetaInfo> => {
    return await invoke<VideoMetaInfo>('toolbox_probe_video', { videoPath });
  },

  toolboxExtractLectureSlides: async (
    payload: ExtractLecturePayload
  ): Promise<ExtractLectureResult> => {
    return await invoke<ExtractLectureResult>('toolbox_extract_lecture_slides', { payload });
  },

  toolboxCancelLectureScan: async (): Promise<boolean> => {
    try {
      await invoke('toolbox_cancel_lecture_scan');
      return true;
    } catch {
      return false;
    }
  },

  toolboxPreviewVideoFrame: async (videoPath: string, timestampSec: number): Promise<string> => {
    return await invoke<string>('toolbox_preview_video_frame', { videoPath, timestampSec });
  },

  toolboxNudgeSlideFrame: async (
    videoPath: string,
    sessionDir: string | null,
    timestampSec: number
  ): Promise<NudgeSlideResult> => {
    return await invoke<NudgeSlideResult>('toolbox_nudge_slide_frame', {
      videoPath,
      sessionDir,
      timestampSec,
    });
  },

  toolboxReadSlideFull: async (imagePath: string): Promise<string> => {
    return await invoke<string>('toolbox_read_slide_full', { imagePath });
  },

  toolboxBuildLecturePdf: async (
    payload: BuildLecturePdfPayload
  ): Promise<BuildLecturePdfResult> => {
    return await invoke<BuildLecturePdfResult>('toolbox_build_lecture_pdf', { payload });
  },

  onLectureCaptureProgress: (callback: (payload: LectureProgressEvent) => void): (() => void) => {
    let unsubscribed = false;
    let unlistenFn: (() => void) | null = null;
    listen<LectureProgressEvent>('lecture-capture-progress', (event) => {
      if (!unsubscribed) callback(event.payload);
    })
      .then((fn) => {
        if (unsubscribed) fn();
        else unlistenFn = fn;
      })
      .catch(() => {});
    return () => {
      unsubscribed = true;
      unlistenFn?.();
    };
  },

  // ── Video Downloader (yt-dlp) & History ──

  toolboxDefaultDownloadDir: async (): Promise<string> => {
    return await invoke<string>('toolbox_default_download_dir');
  },

  toolboxPickDownloadFolder: async (currentDir?: string | null): Promise<string | null> => {
    try {
      return await invoke<string | null>('toolbox_pick_download_folder', {
        currentDir: currentDir ?? null,
      });
    } catch {
      return null;
    }
  },

  toolboxProbeMediaUrl: async (url: string): Promise<MediaUrlInfo> => {
    return await invoke<MediaUrlInfo>('toolbox_probe_media_url', { url });
  },

  toolboxDownloadMedia: async (payload: DownloadMediaPayload): Promise<DownloadMediaResult> => {
    return await invoke<DownloadMediaResult>('toolbox_download_media', { payload });
  },

  toolboxCancelMediaDownload: async (): Promise<boolean> => {
    try {
      await invoke('toolbox_cancel_media_download');
      return true;
    } catch {
      return false;
    }
  },

  onYtdlpDownloadProgress: (callback: (payload: DownloadProgressEvent) => void): (() => void) => {
    let unsubscribed = false;
    let unlistenFn: (() => void) | null = null;
    listen<DownloadProgressEvent>('ytdlp-download-progress', (event) => {
      if (!unsubscribed) callback(event.payload);
    })
      .then((fn) => {
        if (unsubscribed) fn();
        else unlistenFn = fn;
      })
      .catch(() => {});
    return () => {
      unsubscribed = true;
      unlistenFn?.();
    };
  },

  toolboxHistoryList: async (): Promise<ToolboxHistoryItem[]> => {
    return await invoke<ToolboxHistoryItem[]>('toolbox_history_list');
  },

  toolboxHistoryRemove: async (id: string): Promise<ToolboxHistoryItem[]> => {
    return await invoke<ToolboxHistoryItem[]>('toolbox_history_remove', { id });
  },

  toolboxHistoryClear: async (): Promise<boolean> => {
    try {
      await invoke('toolbox_history_clear');
      return true;
    } catch {
      return false;
    }
  },

  toolboxOpenOutputFile: async (filePath: string): Promise<void> => {
    await invoke('toolbox_open_output_file', { filePath });
  },

  // ── Photo Downloader (gallery-dl) ──

  toolboxProbeGalleryUrl: async (url: string): Promise<GalleryUrlInfo> => {
    return await invoke<GalleryUrlInfo>('toolbox_probe_gallery_url', { url });
  },

  toolboxDownloadGallery: async (
    payload: DownloadGalleryPayload
  ): Promise<DownloadGalleryResult> => {
    return await invoke<DownloadGalleryResult>('toolbox_download_gallery', { payload });
  },

  toolboxCancelGalleryDownload: async (): Promise<boolean> => {
    try {
      await invoke('toolbox_cancel_gallery_download');
      return true;
    } catch {
      return false;
    }
  },

  onGalleryDownloadProgress: (callback: (payload: GalleryProgressEvent) => void): (() => void) => {
    let unsubscribed = false;
    let unlistenFn: (() => void) | null = null;
    listen<GalleryProgressEvent>('gallerydl-download-progress', (event) => {
      if (!unsubscribed) callback(event.payload);
    })
      .then((fn) => {
        if (unsubscribed) fn();
        else unlistenFn = fn;
      })
      .catch(() => {});
    return () => {
      unsubscribed = true;
      unlistenFn?.();
    };
  },

  // ── File Converter (Images, Video & Audio) ──

  toolboxPickConvertFiles: async (): Promise<string[]> => {
    try {
      return await invoke<string[]>('toolbox_pick_convert_files');
    } catch {
      return [];
    }
  },

  toolboxPickConvertFolder: async (): Promise<string | null> => {
    try {
      return await invoke<string | null>('toolbox_pick_convert_folder');
    } catch {
      return null;
    }
  },

  toolboxInspectConvertFiles: async (paths: string[]): Promise<ConvertFileItem[]> => {
    try {
      return await invoke<ConvertFileItem[]>('toolbox_inspect_convert_files', { paths });
    } catch {
      return [];
    }
  },

  toolboxRunFileConvert: async (payload: RunFileConvertPayload): Promise<FileConvertResult> => {
    return await invoke<FileConvertResult>('toolbox_run_file_convert', { payload });
  },

  toolboxCancelFileConvert: async (): Promise<boolean> => {
    try {
      await invoke('toolbox_cancel_file_convert');
      return true;
    } catch {
      return false;
    }
  },

  onFileConvertProgress: (callback: (payload: FileConvertProgressEvent) => void): (() => void) => {
    let unsubscribed = false;
    let unlistenFn: (() => void) | null = null;
    listen<FileConvertProgressEvent>('file-convert-progress', (event) => {
      if (!unsubscribed) callback(event.payload);
    })
      .then((fn) => {
        if (unsubscribed) fn();
        else unlistenFn = fn;
      })
      .catch(() => {});
    return () => {
      unsubscribed = true;
      unlistenFn?.();
    };
  },
};
