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
    <div
      className="rounded-2xl p-8 sm:p-10 text-center space-y-5"
      style={{
        backgroundImage:
          'linear-gradient(155deg, #edf8f4 0%, #dcf2ea 50%, #c7e8dc 100%)',
      }}
    >
      <div className="h-12 w-12 rounded-2xl bg-white/85 text-[#141416] flex items-center justify-center mx-auto shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
        {isProbing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />}
      </div>

      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="text-[18px] font-semibold text-[#141416] tracking-[-0.02em]">
          Paste a link to get started
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Supports YouTube, playlists, Vimeo, Reddit, X, SoundCloud, and 1,000+ sites. Available quality and format options appear once your link is checked.
        </p>
      </div>

      <div className="max-w-xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
        <div className="flex-1 flex items-center h-11 rounded-xl bg-white/95 shadow-[0_2px_12px_rgba(15,23,42,0.06)] px-3.5 gap-2">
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
            className="flex-1 bg-transparent text-xs text-[#141416] placeholder:text-slate-400 outline-none"
          />
          <button
            type="button"
            disabled={isProbing}
            onClick={onPasteAndFetch}
            className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-[11px] font-medium text-slate-600 hover:text-[#141416] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ClipboardPaste className="h-3 w-3" />
            <span>Paste</span>
          </button>
        </div>

        <button
          type="button"
          disabled={!urlInput.trim() || isProbing}
          onClick={onFetch}
          className="h-11 px-5 rounded-xl bg-[#141416] hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 shadow-[0_4px_14px_rgba(15,23,42,0.14)] cursor-pointer shrink-0"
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

      <p className="text-[11px] text-slate-500">
        {isProbing
          ? 'Fetching video details and available qualities...'
          : 'Downloads directly to your chosen folder · No duplicate copies'}
      </p>
    </div>

    {errorMsg && (
      <div className="px-4 py-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{errorMsg}</div>
    )}

    <div className="flex items-center justify-between px-2 text-[11.5px] text-slate-500">
      <span className="inline-flex items-center gap-1.5 truncate">
        <FolderOpen className="h-3.5 w-3.5 text-slate-400 shrink-0" />
        <span className="truncate">Saves to {outputDir || 'Downloads/Solstice'}</span>
      </span>
      <button
        type="button"
        onClick={onPickFolder}
        className="text-[#141416] font-medium hover:underline cursor-pointer shrink-0 ml-3"
      >
        Change
      </button>
    </div>
  </div>
);
