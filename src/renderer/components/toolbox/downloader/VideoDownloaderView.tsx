import React, { useEffect, useState } from 'react';
import { ArrowLeft, Download, FolderOpen, Loader2 } from 'lucide-react';
import {
  DownloadMediaResult,
  DownloadProgressEvent,
  MediaUrlInfo,
} from '@shared/types/toolbox';
import {
  AudioFormatId,
  AudioQualityId,
  DownloaderFormatPanel,
  VideoFormatId,
  VideoQualityId,
} from './DownloaderFormatPanel';
import { DownloaderLinkHero } from './DownloaderLinkHero';
import {
  DownloaderExtraOptions,
  DownloaderOptionsPanel,
} from './DownloaderOptionsPanel';
import { DownloaderResultCard } from './DownloaderResultCard';
import { MediaPreviewCard } from './MediaPreviewCard';

interface VideoDownloaderViewProps {
  onBack: () => void;
}

const SAVE_DIR_STORAGE_KEY = 'solstice-toolbox-download-dir';

function pickSmartDefaultQuality(heights: number[]): VideoQualityId {
  if (heights.length === 0) return '1080';
  if (heights.some((h) => Math.abs(h - 1080) <= 90)) return '1080';
  if (heights[0] >= 2000) return '2160';
  if (heights[0] >= 1350) return '1440';
  if (heights[0] >= 680) return '720';
  if (heights[0] >= 440) return '480';
  return 'best';
}

export const VideoDownloaderView: React.FC<VideoDownloaderViewProps> = ({ onBack }) => {
  const [urlInput, setUrlInput] = useState('');
  const [mediaInfo, setMediaInfo] = useState<MediaUrlInfo | null>(null);
  const [isProbing, setIsProbing] = useState(false);

  const [mode, setMode] = useState<'video' | 'audio'>('video');
  const [videoQuality, setVideoQuality] = useState<VideoQualityId>('1080');
  const [videoFormat, setVideoFormat] = useState<VideoFormatId>('mp4');
  const [audioFormat, setAudioFormat] = useState<AudioFormatId>('mp3');
  const [audioQuality, setAudioQuality] = useState<AudioQualityId>('0');

  const [outputDir, setOutputDir] = useState('');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [extras, setExtras] = useState<DownloaderExtraOptions>({
    subtitleMode: 'none',
    subtitleLang: 'en',
    embedThumbnail: true,
    embedMetadata: true,
    skipSponsors: false,
    downloadPlaylist: false,
    playlistRange: '',
    trimStart: '',
    trimEnd: '',
    cookiesBrowser: '',
  });

  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState<DownloadProgressEvent | null>(null);
  const [result, setResult] = useState<DownloadMediaResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(SAVE_DIR_STORAGE_KEY);
    if (saved) {
      setOutputDir(saved);
    } else {
      window.solsticeAPI
        ?.toolboxDefaultDownloadDir?.()
        .then((dir) => {
          if (dir) setOutputDir(dir);
        })
        .catch(() => {});
    }
    const unsub = window.solsticeAPI?.onYtdlpDownloadProgress?.((ev) => setProgress(ev));
    return () => unsub?.();
  }, []);

  const fetchLink = async (rawUrl: string) => {
    const clean = rawUrl.trim();
    if (!clean || isProbing || isDownloading) return;
    setErrorMsg(null);
    setResult(null);
    setIsProbing(true);
    try {
      const info = await window.solsticeAPI?.toolboxProbeMediaUrl?.(clean);
      if (info) {
        setMediaInfo(info);
        // Smart defaults tailored to the fetched media
        if (!info.isPlaylist && info.availableHeights.length === 0) {
          setMode('audio');
        } else {
          setMode('video');
          setVideoQuality(pickSmartDefaultQuality(info.availableHeights));
        }
        setExtras((prev) => ({
          ...prev,
          downloadPlaylist: info.isPlaylist,
          playlistRange: '',
          trimStart: '',
          trimEnd: '',
          subtitleLang: info.subtitleLangs.includes('en')
            ? 'en'
            : info.subtitleLangs[0] || 'en',
        }));
        setOptionsOpen(info.isPlaylist);
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setIsProbing(false);
    }
  };

  const handlePasteAndFetch = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        setUrlInput(text);
        if (text.startsWith('http://') || text.startsWith('https://')) {
          await fetchLink(text);
        }
      }
    } catch {
      // Clipboard unavailable
    }
  };

  const handlePickFolder = async () => {
    const picked = await window.solsticeAPI?.toolboxPickDownloadFolder?.(outputDir);
    if (picked) {
      setOutputDir(picked);
      localStorage.setItem(SAVE_DIR_STORAGE_KEY, picked);
    }
  };

  const handleReset = () => {
    setResult(null);
    setMediaInfo(null);
    setUrlInput('');
    setErrorMsg(null);
    setOptionsOpen(false);
  };

  const handleStartDownload = async () => {
    if (!mediaInfo || isDownloading) return;
    const targetDir =
      outputDir || (await window.solsticeAPI?.toolboxDefaultDownloadDir?.()) || '';
    if (!targetDir) return;
    if (!outputDir) setOutputDir(targetDir);

    setErrorMsg(null);
    setResult(null);
    setIsDownloading(true);
    setProgress({ stage: 'start', detail: 'Starting download...', percent: 2 });
    try {
      const res = await window.solsticeAPI?.toolboxDownloadMedia?.({
        url: mediaInfo.url,
        outputDir: targetDir,
        mode,
        videoQuality,
        videoFormat,
        audioFormat,
        audioQuality,
        subtitleMode: extras.subtitleMode,
        subtitleLang: extras.subtitleLang,
        embedThumbnail: extras.embedThumbnail,
        embedMetadata: extras.embedMetadata,
        skipSponsors: extras.skipSponsors,
        downloadPlaylist: extras.downloadPlaylist,
        playlistRange: extras.playlistRange || null,
        trimStart: extras.trimStart || null,
        trimEnd: extras.trimEnd || null,
        cookiesBrowser: extras.cookiesBrowser || null,
        titleHint: mediaInfo.title,
        thumbnailUrl: mediaInfo.thumbnailUrl || null,
      });
      if (res?.success) {
        setResult(res);
      } else {
        setErrorMsg(res?.error || 'Download failed.');
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setIsDownloading(false);
    }
  };

  const qualityCtaLabel =
    videoQuality === 'best'
      ? 'Best'
      : videoQuality === '2160'
        ? '4K'
        : videoQuality === '1440'
          ? '2K'
          : `${videoQuality}p`;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#f6f8fb] dark:bg-[#1b1b1e]">
      <header className="px-6 py-3.5 bg-white dark:bg-[#1b1b1e] border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#252529] hover:bg-slate-900/[0.06] dark:hover:bg-[#2e2e34] text-xs font-medium text-on-surface inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Toolbox</span>
          </button>
          <h1 className="text-[14px] font-semibold text-on-surface truncate">Video Downloader</h1>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-8 pt-6 pb-12">
        <div className="max-w-3xl mx-auto space-y-5">
          {!mediaInfo ? (
            <DownloaderLinkHero
              urlInput={urlInput}
              isProbing={isProbing}
              errorMsg={errorMsg}
              outputDir={outputDir}
              onChangeUrl={(v) => {
                setUrlInput(v);
                if (errorMsg) setErrorMsg(null);
              }}
              onPasteAndFetch={() => void handlePasteAndFetch()}
              onFetch={() => void fetchLink(urlInput)}
              onPickFolder={() => void handlePickFolder()}
            />
          ) : result?.success ? (
            /* STAGE 3: Clean Completion Card */
            <DownloaderResultCard
              result={result}
              outputDir={outputDir}
              onReset={handleReset}
            />
          ) : (
            /* STAGE 2: Tailored Options Desk (shown only after link is processed) */
            <>
              <MediaPreviewCard
                info={mediaInfo}
                disabled={isDownloading}
                onChangeLink={handleReset}
              />

              {errorMsg && (
                <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">
                  {errorMsg}
                </div>
              )}

              <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-5 space-y-5">
                <DownloaderFormatPanel
                  mode={mode}
                  availableHeights={mediaInfo.availableHeights}
                  isPlaylist={mediaInfo.isPlaylist}
                  videoQuality={videoQuality}
                  videoFormat={videoFormat}
                  audioFormat={audioFormat}
                  audioQuality={audioQuality}
                  onChangeMode={setMode}
                  onChangeVideoQuality={setVideoQuality}
                  onChangeVideoFormat={setVideoFormat}
                  onChangeAudioFormat={setAudioFormat}
                  onChangeAudioQuality={setAudioQuality}
                />

                <DownloaderOptionsPanel
                  open={optionsOpen}
                  mode={mode}
                  isPlaylist={mediaInfo.isPlaylist}
                  playlistCount={mediaInfo.playlistCount}
                  subtitleLangs={mediaInfo.subtitleLangs}
                  options={extras}
                  onToggleOpen={() => setOptionsOpen((o) => !o)}
                  onChange={(patch) => setExtras((prev) => ({ ...prev, ...patch }))}
                />

                {/* Footer: Save location + Download / Progress */}
                <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
                  {isDownloading ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-on-surface inline-flex items-center gap-2 min-w-0 truncate">
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                          <span className="truncate">
                            {progress?.detail || 'Downloading...'}
                            {progress?.speed ? ` · ${progress.speed}` : ''}
                            {progress?.eta ? ` · ETA ${progress.eta}` : ''}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => void window.solsticeAPI?.toolboxCancelMediaDownload?.()}
                          className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-[11px] font-medium text-on-surface cursor-pointer shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#f6f8fb] dark:bg-[#1c1c20] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#141416] dark:bg-[#6dc4a6] transition-all duration-200"
                          style={{ width: `${Math.max(4, progress?.percent ?? 4)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handlePickFolder}
                        className="h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-xs text-slate-600 dark:text-slate-300 hover:text-on-surface inline-flex items-center gap-2 max-w-[340px] cursor-pointer"
                      >
                        <FolderOpen className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{outputDir || 'Downloads/Solstice'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleStartDownload}
                        className="h-9 px-5 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>
                          {mode === 'audio'
                            ? `Download ${audioFormat.toUpperCase()}`
                            : `Download ${qualityCtaLabel} ${videoFormat.toUpperCase()}`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
