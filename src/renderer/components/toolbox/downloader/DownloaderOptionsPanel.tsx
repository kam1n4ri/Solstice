import React from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DownloaderExtraOptions {
  subtitleMode: 'none' | 'embed' | 'srt';
  subtitleLang: string;
  embedThumbnail: boolean;
  embedMetadata: boolean;
  skipSponsors: boolean;
  downloadPlaylist: boolean;
  playlistRange: string;
  trimStart: string;
  trimEnd: string;
  cookiesBrowser: string;
}

interface DownloaderOptionsPanelProps {
  open: boolean;
  mode: 'video' | 'audio';
  isPlaylist: boolean;
  playlistCount: number;
  subtitleLangs: string[];
  options: DownloaderExtraOptions;
  onToggleOpen: () => void;
  onChange: (patch: Partial<DownloaderExtraOptions>) => void;
}

export const DownloaderOptionsPanel: React.FC<DownloaderOptionsPanelProps> = ({
  open,
  mode,
  isPlaylist,
  playlistCount,
  subtitleLangs,
  options,
  onToggleOpen,
  onChange,
}) => {
  const segCls = (active: boolean) =>
    cn(
      'flex-1 h-8 rounded-lg text-[11px] font-medium transition-colors cursor-pointer',
      active
        ? 'bg-white dark:bg-[#32323a] text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none'
        : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
    );

  const langChoices = subtitleLangs.length > 0 ? subtitleLangs : ['en', 'hi', 'es', 'fr', 'de', 'ja'];
  const activeCount = [
    options.subtitleMode !== 'none',
    Boolean(options.trimStart.trim() || options.trimEnd.trim()),
    options.skipSponsors,
    Boolean(options.cookiesBrowser),
    isPlaylist && Boolean(options.playlistRange.trim()),
  ].filter(Boolean).length;

  return (
    <div className="border-t border-slate-900/[0.06] dark:border-white/[0.06] pt-3">
      <button
        type="button"
        onClick={onToggleOpen}
        className="w-full flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface cursor-pointer py-1"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
          <span>More options</span>
          {activeCount > 0 && (
            <span className="text-[11px] text-slate-400">· {activeCount} active</span>
          )}
        </span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>

      {open && (
        <div className="pt-4 space-y-4">
          {isPlaylist && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px] gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Playlist ({playlistCount} videos)
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                  <button
                    type="button"
                    onClick={() => onChange({ downloadPlaylist: false })}
                    className={segCls(!options.downloadPlaylist)}
                  >
                    First Video Only
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ downloadPlaylist: true })}
                    className={segCls(options.downloadPlaylist)}
                  >
                    Full Playlist
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Range (optional)</label>
                <input
                  type="text"
                  disabled={!options.downloadPlaylist}
                  value={options.playlistRange}
                  onChange={(e) => onChange({ playlistRange: e.target.value })}
                  placeholder="e.g. 1-5"
                  className="w-full h-10 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 disabled:opacity-40 outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
                />
              </div>
            </div>
          )}

          {mode === 'video' && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Subtitles</label>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                  {[
                    { id: 'none' as const, label: 'Off' },
                    { id: 'embed' as const, label: 'Embed' },
                    { id: 'srt' as const, label: 'Save .srt' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ subtitleMode: opt.id })}
                      className={segCls(options.subtitleMode === opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Language</label>
                <select
                  disabled={options.subtitleMode === 'none'}
                  value={options.subtitleLang}
                  onChange={(e) => onChange({ subtitleLang: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-on-surface disabled:opacity-40 outline-none cursor-pointer"
                >
                  {langChoices.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {!isPlaylist && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Clip Start (optional, mm:ss)</label>
                <input
                  type="text"
                  value={options.trimStart}
                  onChange={(e) => onChange({ trimStart: e.target.value })}
                  placeholder="00:00"
                  className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500 dark:text-slate-400">Clip End (optional, mm:ss)</label>
                <input
                  type="text"
                  value={options.trimEnd}
                  onChange={(e) => onChange({ trimEnd: e.target.value })}
                  placeholder="Full length"
                  className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] text-xs text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.embedThumbnail}
                  onChange={(e) => onChange({ embedThumbnail: e.target.checked })}
                  className="rounded accent-[#141416] dark:accent-[#6dc4a6]"
                />
                <span>Cover art</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.embedMetadata}
                  onChange={(e) => onChange({ embedMetadata: e.target.checked })}
                  className="rounded accent-[#141416] dark:accent-[#6dc4a6]"
                />
                <span>Chapters &amp; metadata</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={options.skipSponsors}
                  onChange={(e) => onChange({ skipSponsors: e.target.checked })}
                  className="rounded accent-[#141416] dark:accent-[#6dc4a6]"
                />
                <span>Skip sponsors</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Browser cookies:</span>
              <select
                value={options.cookiesBrowser}
                onChange={(e) => onChange({ cookiesBrowser: e.target.value })}
                className="h-8 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#1c1c20] text-[11.5px] text-on-surface outline-none cursor-pointer"
              >
                <option value="">None</option>
                <option value="firefox">Firefox</option>
                <option value="chrome">Chrome</option>
                <option value="brave">Brave</option>
                <option value="edge">Edge</option>
                <option value="safari">Safari</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
