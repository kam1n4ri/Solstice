import React, { useMemo } from 'react';
import { BookOpen, FileText, PenTool, Search, Wrench, X } from 'lucide-react';
import { RecentFileRecord, ToolDefinition, ToolId } from '@shared/types';
import { SpinRingStats, RingStudioItem } from '@/components/ui/spin-ring-stats';
import { AppGrid } from './AppGrid';

interface HubHomeViewProps {
  searchInputRef: React.RefObject<HTMLInputElement>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onClearSearch: () => void;
  tools: ToolDefinition[];
  activeTools: ToolId[];
  recentFiles: RecentFileRecord[];
  onLaunchTool: (toolId: ToolId, filePath?: string) => Promise<void>;
  onViewAllFiles: () => void;
}

/** Hub Home workspace featuring the 3D pale-matte SpinRing studio stage, search, and live recents. */
export const HubHomeView: React.FC<HubHomeViewProps> = ({
  searchInputRef,
  searchQuery,
  onSearchChange,
  onClearSearch,
  tools,
  activeTools,
  recentFiles,
  onLaunchTool,
  onViewAllFiles,
}) => {
  const isSearching = Boolean(searchQuery.trim());

  const ringItems: RingStudioItem[] = useMemo(
    () => [
      {
        id: 'docs',
        title: 'Docs',
        note: 'Documents & writing',
        detail: 'docs',
        icon: FileText,
        lightTones: ['#edf4fd', '#dfebfb', '#cedff8', '#bfd4f5'],
        darkTones: ['#1b1d24', '#16181e', '#121318', '#0e0f13'],
        light: {
          angle: 168,
          glow: 'linear-gradient(64deg, transparent 30%, rgba(255,255,255,0.28) 48%, transparent 64%)',
        },
        glow: '#60a5fa',
        isOpen: activeTools.includes('docs'),
      },
      {
        id: 'pdf',
        title: 'PDF',
        note: 'Reader & 12 offline tools',
        detail: 'pdf',
        icon: BookOpen,
        lightTones: ['#fdf0f3', '#fae0e7', '#f5ced9', '#eebcc9'],
        darkTones: ['#1b1d24', '#16181e', '#121318', '#0e0f13'],
        light: {
          angle: 205,
          glow: 'linear-gradient(20deg, rgba(255,255,255,0.32) 0%, transparent 40%)',
        },
        glow: '#fb7185',
        isOpen: activeTools.includes('pdf'),
      },
      {
        id: 'whiteboard',
        title: 'Whiteboard',
        note: 'Canvas & diagrams',
        detail: 'whiteboard',
        icon: PenTool,
        lightTones: ['#fdf6e8', '#f8ebd0', '#f3deb7', '#ecd09e'],
        darkTones: ['#1b1d24', '#16181e', '#121318', '#0e0f13'],
        light: {
          angle: 180,
          glow: 'linear-gradient(180deg, transparent 52%, rgba(255,255,255,0.25) 78%, transparent 100%)',
        },
        glow: '#fbbf24',
        isOpen: activeTools.includes('whiteboard'),
      },
      {
        id: 'toolbox',
        title: 'Toolbox',
        note: 'Everyday offline utilities',
        detail: 'toolbox',
        icon: Wrench,
        lightTones: ['#edf8f4', '#dcf2ea', '#c7e8dc', '#b1dccd'],
        darkTones: ['#1b1d24', '#16181e', '#121318', '#0e0f13'],
        light: {
          angle: 196,
          glow: 'linear-gradient(24deg, rgba(255,255,255,0.34) 0%, transparent 44%)',
        },
        glow: '#34d399',
        isOpen: activeTools.includes('toolbox'),
      },
    ],
    [activeTools]
  );

  const handleActivateRingItem = (item: RingStudioItem) => {
    onLaunchTool(item.id as ToolId);
  };

  return (
    <div className="w-full px-8 pt-6 pb-12 max-w-5xl mx-auto">
      <header className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
            Home
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Open a studio or pick up where you left off.
          </p>
        </div>

        <div className="solstice-glass-elevated group/search w-full sm:w-80 lg:w-96 relative flex items-center h-10 rounded-xl bg-surface-container-lowest dark:bg-[#1c1d21] border border-outline-variant/25 dark:border-white/[0.09] shadow-[0_1px_3px_rgba(15,23,42,0.05)] focus-within:ring-2 focus-within:ring-slate-900/[0.05] dark:focus-within:ring-white/[0.12] transition-all overflow-hidden">
          <Search className="ml-3.5 text-slate-400 dark:text-slate-500 group-focus-within/search:text-on-surface transition-colors pointer-events-none h-3.5 w-3.5 shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search studios or recent files..."
            className="flex-1 h-full px-3 bg-transparent text-on-surface placeholder:text-slate-400 dark:placeholder:text-slate-500 text-xs outline-none"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label="Clear search"
              className="mr-2.5 p-1 rounded-lg text-outline hover:text-on-surface transition-colors cursor-pointer outline-none"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none mr-3 px-2 py-0.5 rounded-md text-[10px] font-mono text-slate-500 dark:text-slate-400 bg-slate-900/[0.045] dark:bg-white/[0.07]">
              /
            </kbd>
          )}
        </div>
      </header>

      {!isSearching && (
        <div className="mb-8">
          <SpinRingStats items={ringItems} onActivateItem={handleActivateRingItem} />
        </div>
      )}

      <AppGrid
        tools={tools}
        activeTools={activeTools}
        isSearching={isSearching}
        showStudiosGrid={isSearching}
        onLaunchTool={onLaunchTool}
        recentFiles={recentFiles}
        onViewAllFiles={onViewAllFiles}
      />
    </div>
  );
};
