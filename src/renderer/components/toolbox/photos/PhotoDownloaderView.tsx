import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  DownloadGalleryResult,
  GalleryProgressEvent,
  GalleryUrlInfo,
} from '@shared/types/toolbox';
import { PhotoLinkHero } from './PhotoLinkHero';
import { PhotoOptionsCard } from './PhotoOptionsCard';
import { PhotoPreviewCard } from './PhotoPreviewCard';
import { PhotoResultCard } from './PhotoResultCard';

interface PhotoDownloaderViewProps {
  onBack: () => void;
}

const SAVE_DIR_STORAGE_KEY = 'solstice-toolbox-download-dir';

export const PhotoDownloaderView: React.FC<PhotoDownloaderViewProps> = ({ onBack }) => {
  const [urlInput, setUrlInput] = useState('');
  const [galleryInfo, setGalleryInfo] = useState<GalleryUrlInfo | null>(null);
  const [isProbing, setIsProbing] = useState(false);

  const [outputFormat, setOutputFormat] = useState<'original' | 'jpg' | 'png' | 'webp'>('original');
  const [createSubfolder, setCreateSubfolder] = useState(true);
  const [rangeInput, setRangeInput] = useState('');
  const [writeMetadata, setWriteMetadata] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const [outputDir, setOutputDir] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState<GalleryProgressEvent | null>(null);
  const [result, setResult] = useState<DownloadGalleryResult | null>(null);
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
    const unsub = window.solsticeAPI?.onGalleryDownloadProgress?.((ev) => setProgress(ev));
    return () => unsub?.();
  }, []);

  const fetchLink = async (rawUrl: string) => {
    const clean = rawUrl.trim();
    if (!clean || isProbing || isDownloading) return;
    setErrorMsg(null);
    setResult(null);
    setIsProbing(true);
    try {
      const info = await window.solsticeAPI?.toolboxProbeGalleryUrl?.(clean);
      if (info) {
        setGalleryInfo(info);
        setCreateSubfolder(info.itemCount > 1);
        setRangeInput('');
        setMoreOpen(info.hasMore);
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
    setGalleryInfo(null);
    setUrlInput('');
    setErrorMsg(null);
    setMoreOpen(false);
  };

  const handleStartDownload = async () => {
    if (!galleryInfo || isDownloading) return;
    const targetDir =
      outputDir || (await window.solsticeAPI?.toolboxDefaultDownloadDir?.()) || '';
    if (!targetDir) return;
    if (!outputDir) setOutputDir(targetDir);

    setErrorMsg(null);
    setResult(null);
    setIsDownloading(true);
    setProgress({ stage: 'start', detail: 'Starting download...', downloaded: 0, percent: 4 });
    try {
      const res = await window.solsticeAPI?.toolboxDownloadGallery?.({
        url: galleryInfo.url,
        outputDir: targetDir,
        outputFormat,
        createSubfolder: galleryInfo.itemCount > 1 ? createSubfolder : false,
        range: rangeInput.trim() || null,
        writeMetadata,
        titleHint: galleryInfo.title,
        expectedCount: galleryInfo.hasMore ? null : galleryInfo.itemCount,
        thumbnailUrl: galleryInfo.previewItems[0]?.url || null,
      });
      if (res?.success) {
        setResult(res);
      } else {
        setErrorMsg(res?.error || 'Could not download photos.');
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setIsDownloading(false);
    }
  };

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
          <h1 className="text-[14px] font-semibold text-on-surface truncate">Photo Downloader</h1>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-8 pt-6 pb-12">
        <div className="max-w-3xl mx-auto space-y-5">
          {!galleryInfo ? (
            <PhotoLinkHero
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
            <PhotoResultCard result={result} onReset={handleReset} />
          ) : (
            <>
              <PhotoPreviewCard
                info={galleryInfo}
                disabled={isDownloading}
                onChangeLink={handleReset}
              />

              {errorMsg && (
                <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">
                  {errorMsg}
                </div>
              )}

              <PhotoOptionsCard
                itemCount={galleryInfo.itemCount}
                hasMore={galleryInfo.hasMore}
                outputFormat={outputFormat}
                createSubfolder={createSubfolder}
                rangeInput={rangeInput}
                writeMetadata={writeMetadata}
                moreOpen={moreOpen}
                outputDir={outputDir}
                isDownloading={isDownloading}
                progress={progress}
                onChangeFormat={setOutputFormat}
                onChangeSubfolder={setCreateSubfolder}
                onChangeRange={setRangeInput}
                onChangeMetadata={setWriteMetadata}
                onToggleMore={() => setMoreOpen((o) => !o)}
                onPickFolder={() => void handlePickFolder()}
                onStartDownload={() => void handleStartDownload()}
                onCancelDownload={() => void window.solsticeAPI?.toolboxCancelGalleryDownload?.()}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
