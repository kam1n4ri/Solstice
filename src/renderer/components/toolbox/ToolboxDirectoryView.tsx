import React from 'react';
import { ArrowUpRight, Clapperboard, Download, ImageDown } from 'lucide-react';
import { ToolboxRouteId } from './ToolboxSidebar';

interface ToolboxDirectoryViewProps {
  onOpenTool: (route: ToolboxRouteId) => void;
}

const TOOLBOX_CARDS: Array<{
  route: ToolboxRouteId;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  cta: string;
}> = [
  {
    route: 'video-downloader',
    title: 'Video Downloader',
    subtitle: 'yt-dlp · Video, Audio & Playlists',
    description:
      'Download videos up to 4K, extract MP3/FLAC audio, embed subtitles or cover art, trim clips, and save full playlists directly to your folder.',
    icon: Download,
    cta: 'Open Video Downloader',
  },
  {
    route: 'photo-downloader',
    title: 'Photo Downloader',
    subtitle: 'gallery-dl · Photos, Albums & Art',
    description:
      'Save full-resolution photos and entire galleries from Pinterest, Reddit, Imgur, ArtStation, Unsplash, Flickr, DeviantArt, and direct image links — no sign-in required.',
    icon: ImageDown,
    cta: 'Open Photo Downloader',
  },
  {
    route: 'lecture-capture',
    title: 'Lecture Capture',
    subtitle: 'Video → Slides PDF',
    description:
      'Pulls every potential board page from a lecture recording as real crisp screenshots so you can click the best pages, scrub any moment, and build a PDF.',
    icon: Clapperboard,
    cta: 'Open Lecture Capture',
  },
];

/** Clean Ref #13 minimal monochrome directory for Solstice Toolbox mini-utilities. */
export const ToolboxDirectoryView: React.FC<ToolboxDirectoryViewProps> = ({
  onOpenTool,
}) => {
  return (
    <div className="w-full max-w-5xl mx-auto px-8 pt-7 pb-12 space-y-7">
      <header className="space-y-1">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[22px] font-semibold text-[#141416] tracking-[-0.02em]">
            Toolbox
          </h1>
          <span className="text-xs text-slate-400">{TOOLBOX_CARDS.length}</span>
        </div>
        <p className="text-xs text-slate-500">
          Focused single-purpose utilities for everyday tasks.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {TOOLBOX_CARDS.map((tool) => {
          const Icon = tool.icon;
          return (
            <section
              key={tool.route}
              onClick={() => onOpenTool(tool.route)}
              className="group rounded-2xl bg-white border border-slate-900/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:-translate-y-0.5 hover:shadow-[0_14px_32px_-12px_rgba(15,23,42,0.12)] transition-all overflow-hidden flex flex-col cursor-pointer"
            >
              {/* Soft matte sage graphic stage */}
              <div
                className="h-32 px-5 flex items-center justify-between"
                style={{
                  backgroundImage:
                    'linear-gradient(155deg, #edf8f4 0%, #dcf2ea 52%, #c7e8dc 100%)',
                }}
              >
                <div className="h-10 w-10 rounded-2xl bg-white/90 text-[#141416] flex items-center justify-center shadow-[0_4px_14px_rgba(15,23,42,0.06)]">
                  <Icon className="h-4.5 w-4.5" />
                </div>

                {tool.route === 'video-downloader' && (
                  <div className="w-28 h-16 rounded-xl bg-white/80 backdrop-blur-sm p-2.5 flex flex-col justify-between shadow-[0_4px_14px_rgba(15,23,42,0.05)]">
                    <div className="flex items-center justify-between text-[9px] font-medium text-slate-500">
                      <span>4K · MP4</span>
                      <span>MP3</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div className="h-full w-3/4 rounded-full bg-[#141416]" />
                    </div>
                  </div>
                )}

                {tool.route === 'photo-downloader' && (
                  <div className="w-28 h-16 rounded-xl bg-white/80 backdrop-blur-sm p-2 grid grid-cols-3 gap-1.5 shadow-[0_4px_14px_rgba(15,23,42,0.05)]">
                    <div className="rounded-md bg-[#edf8f4]" />
                    <div className="rounded-md bg-slate-200/80" />
                    <div className="rounded-md bg-[#141416]/15" />
                    <div className="col-span-2 rounded-md bg-slate-100" />
                    <div className="rounded-md bg-[#dcf2ea]" />
                  </div>
                )}

                {tool.route === 'lecture-capture' && (
                  <div className="w-28 h-16 rounded-xl bg-white/80 backdrop-blur-sm p-2.5 flex items-center justify-between gap-2 shadow-[0_4px_14px_rgba(15,23,42,0.05)]">
                    <div className="space-y-1.5 flex-1">
                      <div className="h-1.5 w-8 rounded-full bg-[#141416]/75" />
                      <div className="h-1.5 w-full rounded-full bg-slate-200" />
                      <div className="h-1.5 w-4/5 rounded-full bg-slate-200" />
                    </div>
                    <div className="h-10 w-9 rounded-lg bg-[#f6f8fb] border border-slate-900/[0.06] flex items-center justify-center text-[9px] font-semibold text-slate-500">
                      PDF
                    </div>
                  </div>
                )}
              </div>

              {/* Clean monochrome card body */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-slate-400">{tool.subtitle}</p>
                  <h2 className="text-[15.5px] font-semibold text-[#141416] tracking-[-0.015em]">
                    {tool.title}
                  </h2>
                  <p className="text-xs text-slate-500 leading-relaxed">{tool.description}</p>
                </div>

                <div>
                  <span className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-[#f6f8fb] group-hover:bg-slate-900/[0.06] text-[#141416] text-xs font-medium transition-colors">
                    <span>{tool.cta}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
