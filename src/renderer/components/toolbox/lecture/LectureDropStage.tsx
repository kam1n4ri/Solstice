import React from 'react';
import { Clapperboard, Film, Loader2, Play, SlidersHorizontal, Upload } from 'lucide-react';
import { LectureProgressEvent, VideoMetaInfo } from '@shared/types/toolbox';
import { cn } from '@/lib/utils';

interface LectureDropStageProps {
  video: VideoMetaInfo | null;
  isDragging: boolean;
  isScanning: boolean;
  progress: LectureProgressEvent | null;
  sensitivity: 'low' | 'balanced' | 'high';
  intervalSec: number;
  startInput: string;
  endInput: string;
  onChangeSensitivity: (s: 'low' | 'balanced' | 'high') => void;
  onChangeInterval: (sec: number) => void;
  onChangeStart: (v: string) => void;
  onChangeEnd: (v: string) => void;
  onPickVideo: () => void;
  onClearVideo: () => void;
  onStartScan: () => void;
  onOpenManualScrubber: () => void;
  onCancelScan: () => void;
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return 'Unknown length';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const LectureDropStage: React.FC<LectureDropStageProps> = ({
  video,
  isDragging,
  isScanning,
  progress,
  sensitivity,
  intervalSec,
  startInput,
  endInput,
  onChangeSensitivity,
  onChangeInterval,
  onChangeStart,
  onChangeEnd,
  onPickVideo,
  onClearVideo,
  onStartScan,
  onOpenManualScrubber,
  onCancelScan,
}) => {
  const segBtn = (active: boolean) =>
    cn(
      'flex-1 h-8 rounded-lg text-[11.5px] font-medium transition-colors cursor-pointer',
      active
        ? 'bg-white dark:bg-[#32323a] text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none'
        : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
    );

  if (!video) {
    return (
      <div className="max-w-3xl mx-auto w-full px-8 pt-6 pb-12">
        <div
          onClick={onPickVideo}
          className={cn(
            'solstice-stage-sage rounded-2xl p-10 text-center space-y-4 cursor-pointer transition-all bg-[linear-gradient(155deg,#edf8f4_0%,#dcf2ea_48%,#c7e8dc_100%)] dark:bg-[linear-gradient(155deg,#1d2d26_0%,#192620_52%,#141f1a_100%)] dark:shadow-[0_14px_36px_-12px_rgba(0,0,0,0.52)]',
            isDragging && 'ring-2 ring-[#141416]/30 dark:ring-white/30 scale-[1.005]'
          )}
        >
          <div className="h-12 w-12 rounded-2xl bg-white/85 dark:bg-white/[0.10] text-[#141416] dark:text-[#f5f5f7] flex items-center justify-center mx-auto shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
            {isDragging ? <Upload className="h-5 w-5" /> : <Clapperboard className="h-5 w-5" />}
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-[17px] font-semibold text-[#141416] dark:text-[#f5f5f7]">
              Drop a lecture video here
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#f5f5f7]/75 leading-relaxed">
              Pulls every potential board page as a real screenshot so you can simply click the cleanest ones, nudge any moment by a few seconds, and build a crisp PDF.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPickVideo();
              }}
              className="h-9 px-4 rounded-xl bg-white/90 hover:bg-white dark:bg-[#f5f5f7] dark:hover:bg-white text-[#141416] text-xs font-medium shadow-[0_2px_8px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.4)] transition-all cursor-pointer"
            >
              Choose Video
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#f5f5f7]/65">
            MP4, MKV, MOV, WebM, AVI · Original video stays untouched
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto w-full px-8 pt-5 pb-12 space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#edf8f4] dark:bg-[#1d2d26] text-on-surface flex items-center justify-center shrink-0">
            <Film className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-on-surface truncate">{video.fileName}</p>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
              {formatDuration(video.durationSec)}
              {video.width > 0 ? ` · ${video.width}×${video.height}` : ''} · {formatSize(video.fileSize)}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isScanning}
          onClick={onClearVideo}
          className="h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] disabled:opacity-40 text-xs font-medium text-on-surface cursor-pointer shrink-0"
        >
          Change
        </button>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-5 space-y-5">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Solstice pulls every potential board page as a real unedited screenshot. Just click the pages you want in your PDF, or open the scrubber on any card to step backward or forward to the exact clean second.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">Candidate Pages</label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              {[
                { id: 'low' as const, label: 'Fewer' },
                { id: 'balanced' as const, label: 'Balanced' },
                { id: 'high' as const, label: 'Detailed' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeSensitivity(s.id)}
                  className={segBtn(sensitivity === s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">Check Every</label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              {[2, 3, 5].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onChangeInterval(sec)}
                  className={segBtn(intervalSec === sec)}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400">Start Time (optional, mm:ss)</label>
            <input
              type="text"
              value={startInput}
              onChange={(e) => onChangeStart(e.target.value)}
              placeholder="00:00"
              className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-slate-400">End Time (optional, mm:ss)</label>
            <input
              type="text"
              value={endInput}
              onChange={(e) => onChangeEnd(e.target.value)}
              placeholder={video.durationSec > 0 ? formatDuration(video.durationSec) : 'Full video'}
              className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
          {isScanning ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-on-surface inline-flex items-center gap-2 min-w-0 truncate">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  <span className="truncate">{progress?.detail || 'Scanning video...'}</span>
                </span>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-slate-500 dark:text-slate-400">{progress?.percent ?? 10}%</span>
                  <button
                    type="button"
                    onClick={onCancelScan}
                    className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-[11px] font-medium text-on-surface cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#f6f8fb] dark:bg-[#1c1c20] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#141416] dark:bg-[#6dc4a6] transition-all duration-200"
                  style={{ width: `${Math.max(5, progress?.percent ?? 10)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
                {video.ffmpegReady
                  ? '100% real frames · Zero AI editing'
                  : 'FFmpeg not found on this PC'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!video.ffmpegReady}
                  onClick={onOpenManualScrubber}
                  className="h-9 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] disabled:opacity-40 text-on-surface text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Scrub Manually</span>
                </button>
                <button
                  type="button"
                  disabled={!video.ffmpegReady}
                  onClick={onStartScan}
                  className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white disabled:opacity-40 text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>Find Potential Pages</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
