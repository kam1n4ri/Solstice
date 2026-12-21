import React from 'react';
import { Music, Video } from 'lucide-react';
import { cn } from '@/lib/utils';

export type VideoQualityId = 'best' | '2160' | '1440' | '1080' | '720' | '480' | '360';
export type VideoFormatId = 'mp4' | 'mkv' | 'webm';
export type AudioFormatId = 'mp3' | 'm4a' | 'opus' | 'wav' | 'flac';
export type AudioQualityId = '0' | '192K' | '128K';

const STANDARD_HEIGHTS: Array<{ id: Exclude<VideoQualityId, 'best'>; height: number; label: string }> = [
  { id: '2160', height: 2160, label: '4K' },
  { id: '1440', height: 1440, label: '2K' },
  { id: '1080', height: 1080, label: '1080p' },
  { id: '720', height: 720, label: '720p' },
  { id: '480', height: 480, label: '480p' },
  { id: '360', height: 360, label: '360p' },
];

interface DownloaderFormatPanelProps {
  mode: 'video' | 'audio';
  availableHeights: number[];
  isPlaylist: boolean;
  videoQuality: VideoQualityId;
  videoFormat: VideoFormatId;
  audioFormat: AudioFormatId;
  audioQuality: AudioQualityId;
  onChangeMode: (m: 'video' | 'audio') => void;
  onChangeVideoQuality: (q: VideoQualityId) => void;
  onChangeVideoFormat: (f: VideoFormatId) => void;
  onChangeAudioFormat: (f: AudioFormatId) => void;
  onChangeAudioQuality: (q: AudioQualityId) => void;
}

export const DownloaderFormatPanel: React.FC<DownloaderFormatPanelProps> = ({
  mode,
  availableHeights,
  isPlaylist,
  videoQuality,
  videoFormat,
  audioFormat,
  audioQuality,
  onChangeMode,
  onChangeVideoQuality,
  onChangeVideoFormat,
  onChangeAudioFormat,
  onChangeAudioQuality,
}) => {
  const segCls = (active: boolean) =>
    cn(
      'flex-1 h-8 px-2.5 rounded-lg text-[11.5px] font-medium transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap',
      active
        ? 'bg-white dark:bg-[#32323a] text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none'
        : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
    );

  // Only show resolutions actually supported by this video (or clean standard set for playlists)
  const qualityOptions: Array<{ id: VideoQualityId; label: string }> = [
    { id: 'best', label: 'Best' },
  ];
  if (!isPlaylist && availableHeights.length > 0) {
    const maxH = availableHeights[0];
    for (const tier of STANDARD_HEIGHTS) {
      const hasClose = availableHeights.some((h) => Math.abs(h - tier.height) <= 90);
      if (hasClose || (tier.height <= maxH && tier.height >= 480 && tier.height <= 1080)) {
        qualityOptions.push({ id: tier.id, label: tier.label });
      }
    }
  } else {
    qualityOptions.push(
      { id: '2160', label: '4K' },
      { id: '1080', label: '1080p' },
      { id: '720', label: '720p' },
      { id: '480', label: '480p' }
    );
  }

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
        <button type="button" onClick={() => onChangeMode('video')} className={segCls(mode === 'video')}>
          <Video className="h-3.5 w-3.5" />
          <span>Video</span>
        </button>
        <button type="button" onClick={() => onChangeMode('audio')} className={segCls(mode === 'audio')}>
          <Music className="h-3.5 w-3.5" />
          <span>Audio Only</span>
        </button>
      </div>

      {mode === 'video' ? (
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_196px] gap-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Resolution</label>
            <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              {qualityOptions.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChangeVideoQuality(q.id)}
                  className={segCls(videoQuality === q.id)}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Format</label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              {(['mp4', 'mkv', 'webm'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeVideoFormat(fmt)}
                  className={segCls(videoFormat === fmt)}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Audio Format</label>
            <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              {(['mp3', 'm4a', 'opus', 'wav', 'flac'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeAudioFormat(fmt)}
                  className={segCls(audioFormat === fmt)}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Quality</label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              {[
                { id: '0' as const, label: 'Best' },
                { id: '192K' as const, label: '192k' },
                { id: '128K' as const, label: '128k' },
              ].map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onChangeAudioQuality(q.id)}
                  className={segCls(audioQuality === q.id)}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
