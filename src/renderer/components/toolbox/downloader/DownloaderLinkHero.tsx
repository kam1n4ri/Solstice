import React from 'react';
import {
  ArrowRight,
  ClipboardPaste,
  Download,
  FolderOpen,
  Link2,
  Loader2,
} from 'lucide-react';

interface DownloaderLinkHeroProps {
  urlInput: string;
  isProbing: boolean;
  errorMsg: string | null;
  outputDir: string;
  onChangeUrl: (v: string) => void;
  onPasteAndFetch: () => void;
  onFetch: () => void;
  onPickFolder: () => void;
}

export const DownloaderLinkHero: React.FC<DownloaderLinkHeroProps> = ({
  urlInput,
  isProbing,
  errorMsg,
  outputDir,
  onChangeUrl,
  onPasteAndFetch,
  onFetch,
  onPickFolder,
}) => (
  <div className="space-y-4">
    <div className="solstice-stage-sage rounded-2xl p-8 sm:p-10 text-center space-y-5 bg-[linear-gradient(155deg,#edf8f4_0%,#dcf2ea_50%,#c7e8dc_100%)] dark:bg-[linear-gradient(155deg,#1d2d26_0%,#192620_52%,#141f1a_100%)] dark:shadow-[0_14px_36px_-12px_rgba(0,0,0,0.52)]">
      <div className="h-12 w-12 rounded-2xl bg-white/85 dark:bg-white/[0.10] text-[#141416] dark:text-[#f5f5f7] flex items-center justify-center mx-auto shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.35)]">
        {isProbing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="text-[18px] font-semibold text-[#141416] dark:text-[#f5f5f7] tracking-[-0.02em]">
          Paste a link to get started
        </h2>
        <p className="text-xs text-slate-600 dark:text-[#f5f5f7]/75 leading-relaxed">
          Supports YouTube, playlists, Vimeo, Reddit, X, SoundCloud, and 1,000+ sites. Available quality and format options appear once your link is checked.
        </p>
      </div>

      <div className="max-w-xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
        <div className="flex-1 flex items-center h-11 rounded-xl bg-white/95 dark:bg-[#1c1c20] shadow-[0_2px_12px_rgba(15,23,42,0.06)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.38)] px-3.5 gap-2">
          <Link2 className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="url"
            value={urlInput}
            disabled={isProbing}
            onChange={(e) => onChangeUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onFetch();
            }}
            placeholder="https://youtube.com/watch?v=..."
            className="flex-1 bg-transparent text-xs text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none"
          />
          <button
            type="button"
            disabled={isProbing}
            onClick={onPasteAndFetch}
            className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#2a2a30] hover:bg-slate-900/[0.06] dark:hover:bg-[#34343c] text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ClipboardPaste className="h-3 w-3" />
            <span>Paste</span>
          </button>
        </div>

        <button
          type="button"
          disabled={!urlInput.trim() || isProbing}
          onClick={onFetch}
          className="h-11 px-5 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white disabled:opacity-40 text-white dark:text-[#141416] text-xs font-medium inline-flex items-center justify-center gap-1.5 shadow-[0_4px_14px_rgba(15,23,42,0.14)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.4)] cursor-pointer shrink-0"
        >
          {isProbing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Checking...</span>
            </>
          ) : (
            <>
              <span>Continue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-[#f5f5f7]/65">
        {isProbing
          ? 'Fetching video details and available qualities...'
          : 'Downloads directly to your chosen folder · No duplicate copies'}
      </p>
    </div>

    {errorMsg && (
      <div className="px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">{errorMsg}</div>
    )}

    <div className="flex items-center justify-between px-2 text-[11.5px] text-slate-500 dark:text-slate-400">
      <span className="inline-flex items-center gap-1.5 truncate">
        <FolderOpen className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        <span className="truncate">Saves to {outputDir || 'Downloads/Solstice'}</span>
      </span>
      <button
        type="button"
        onClick={onPickFolder}
        className="text-on-surface font-medium hover:underline cursor-pointer shrink-0 ml-3"
      >
        Change
      </button>
    </div>
  </div>
);
