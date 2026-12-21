import React from 'react';
import { motion } from 'motion/react';
import { ArrowRightLeft, Clapperboard, Clock, Download, ImageDown, LayoutGrid } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToolboxRouteId =
  | 'home'
  | 'file-converter'
  | 'video-downloader'
  | 'photo-downloader'
  | 'lecture-capture'
  | 'history';

interface ToolboxSidebarProps {
  activeRoute: ToolboxRouteId;
  onSelectRoute: (route: ToolboxRouteId) => void;
}

const NAV_ITEMS: Array<{
  id: ToolboxRouteId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'All Tools', icon: LayoutGrid },
  { id: 'file-converter', label: 'File Converter', icon: ArrowRightLeft },
  { id: 'video-downloader', label: 'Video Downloader', icon: Download },
  { id: 'photo-downloader', label: 'Photo Downloader', icon: ImageDown },
  { id: 'lecture-capture', label: 'Lecture Capture', icon: Clapperboard },
  { id: 'history', label: 'History', icon: Clock },
];

export const ToolboxSidebar: React.FC<ToolboxSidebarProps> = ({
  activeRoute,
  onSelectRoute,
}) => {
  return (
    <aside className="w-60 shrink-0 h-screen flex flex-col justify-between px-3 py-4 bg-surface-container-low select-none">
      <div className="space-y-6">
        <div className="px-3 pt-1 flex items-baseline">
          <span className="text-[19px] tracking-tight font-bold text-on-surface">
            Solstice
          </span>
          <span className="font-caveat text-[23px] font-bold ml-1.5 text-[#3f8f76] dark:text-[#6dc4a6] lowercase tracking-wide">
            toolbox
          </span>
        </div>

        <nav className="space-y-1" aria-label="Solstice Toolbox navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectRoute(item.id)}
                className={cn(
                  'relative w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer',
                  active
                    ? 'text-on-surface font-medium'
                    : 'text-slate-500 dark:text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06]'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="toolbox-sidebar-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-white dark:bg-[#2a2a30] border border-slate-900/[0.07] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="px-3 py-2 text-[11px] text-slate-400 dark:text-slate-500">
        Focused everyday utilities
      </div>
    </aside>
  );
};
