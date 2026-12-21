import React from 'react';
import { Film, ListVideo, RotateCcw } from 'lucide-react';
import { MediaUrlInfo } from '@shared/types/toolbox';

interface MediaPreviewCardProps {
  info: MediaUrlInfo;
  disabled?: boolean;
  onChangeLink: () => void;
}

function formatDuration(sec?: number | null): string {
  if (!sec || sec <= 0) return '';
  const total = Math.round(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${m}:${String(s).padStart(2, '0')}`;
}

export const MediaPreviewCard: React.FC<MediaPreviewCardProps> = ({
  info,
  disabled = false,
  onChangeLink,
}) => {
  const dur = formatDuration(info.durationSec);
  const topRes = info.availableHeights.length > 0 ? `Up to ${info.availableHeights[0]}p` : null;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-4 space-y-3.5">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative w-full sm:w-52 aspect-video rounded-xl bg-[#edf8f4] dark:bg-[#1d2d26] overflow-hidden shrink-0 flex items-center justify-center">
          {info.thumbnailUrl ? (
            <img
              src={info.thumbnailUrl}
              alt={info.title}
              className="w-full h-full object-cover"
            />
          ) : info.isPlaylist ? (
            <ListVideo className="h-6 w-6 text-slate-500" />
          ) : (
            <Film className="h-6 w-6 text-slate-500" />
          )}

          {dur && !info.isPlaylist && (
            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-[#141416]/80 text-white text-[10.5px] font-medium tabular-nums">
              {dur}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h2 className="text-[15px] font-semibold text-on-surface leading-snug line-clamp-2">
                {info.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {[
                  info.uploader,
                  info.extractor,
                  info.isPlaylist ? `Playlist · ${info.playlistCount} videos` : null,
                  topRes,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            <button
              type="button"
              disabled={disabled}
              onClick={onChangeLink}
              className="h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] disabled:opacity-40 text-xs font-medium text-on-surface inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Change Link</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-400 truncate">{info.url}</p>
        </div>
      </div>

      {info.isPlaylist && info.entries.length > 0 && (
        <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06] space-y-1 max-h-28 overflow-y-auto">
          {info.entries.slice(0, 8).map((item) => (
            <p key={item.index} className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
              <span className="text-slate-400 dark:text-slate-500 mr-2 tabular-nums">{item.index}.</span>
              {item.title}
            </p>
          ))}
          {info.playlistCount > 8 && (
            <p className="text-[11px] text-slate-400 dark:text-slate-500 pt-0.5">
              + {info.playlistCount - 8} more videos in playlist
            </p>
          )}
        </div>
      )}
    </div>
  );
};
