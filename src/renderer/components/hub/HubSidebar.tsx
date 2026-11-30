import React from 'react';
import {
  Home,
  FolderOpen,
  RefreshCw,
  FileText,
  Palette,
  Layers,
  Settings,
} from 'lucide-react';
import { ToolCategory } from '@shared/types';
import { cn } from '@/lib/utils';

export type HubViewId = 'apps' | 'files' | 'fonts' | 'updates' | 'settings';

interface HubSidebarProps {
  currentCategory: ToolCategory;
  onSelectCategory: (cat: ToolCategory) => void;
  activeCountsByCategory: Record<ToolCategory, number>;
  activeView: HubViewId;
  onSelectView: (view: HubViewId) => void;
  hasUnseenUpdate?: boolean;
}

export const HubSidebar: React.FC<HubSidebarProps> = ({
  currentCategory,
  onSelectCategory,
  activeCountsByCategory,
  activeView,
  onSelectView,
  hasUnseenUpdate = false,
}) => {
  const activeItemCls =
    'bg-surface-container-lowest text-on-surface font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] border border-outline-variant/25 active:scale-[0.98]';
  const inactiveItemCls =
    'text-on-surface-variant hover:bg-surface-container/60 hover:text-on-surface border border-transparent active:scale-[0.98]';

  return (
    <aside className="w-60 shrink-0 h-screen flex flex-col justify-between px-3 py-4 select-none">
      <div className="space-y-6 overflow-y-auto">
        {/* Clean Brand Wordmark */}
        <div className="px-3 pt-1 pb-1">
          <span className="text-[19px] tracking-tight font-bold text-on-surface">
            Solstice
          </span>
        </div>

        {/* Primary Navigation */}
        <nav className="space-y-1">
          <button
            type="button"
            onClick={() => {
              onSelectView('apps');
              onSelectCategory('all');
            }}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
              activeView === 'apps' && currentCategory === 'all' ? activeItemCls : inactiveItemCls
            )}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('files')}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
              activeView === 'files' ? activeItemCls : inactiveItemCls
            )}
          >
            <FolderOpen className="h-4 w-4 shrink-0" />
            <span>Files &amp; Workspaces</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectView('fonts')}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
              activeView === 'fonts' ? activeItemCls : inactiveItemCls
            )}
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span>Library</span>
          </button>
        </nav>

        {/* Categories */}
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] text-outline tracking-wider uppercase font-semibold">
            Categories
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectView('apps');
              onSelectCategory('productivity');
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
              activeView === 'apps' && currentCategory === 'productivity' ? activeItemCls : inactiveItemCls
            )}
          >
            <div className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0" />
              <span>Productivity</span>
            </div>
            {activeCountsByCategory.productivity > 0 && (
              <span className="text-[10px] bg-blue-50/80 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded-full font-mono">
                {activeCountsByCategory.productivity}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectView('apps');
              onSelectCategory('media');
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
              activeView === 'apps' && currentCategory === 'media' ? activeItemCls : inactiveItemCls
            )}
          >
            <div className="flex items-center gap-2.5">
              <Palette className="h-4 w-4 shrink-0" />
              <span>Media &amp; Canvas</span>
            </div>
            {activeCountsByCategory.media > 0 && (
              <span className="text-[10px] bg-amber-50/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded-full font-mono">
                {activeCountsByCategory.media}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Bottom Utility Links: Updates & Settings */}
      <div className="pt-3 border-t border-outline-variant/15 space-y-1">
        <button
          type="button"
          onClick={() => onSelectView('updates')}
          className={cn(
            'w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
            activeView === 'updates' ? activeItemCls : inactiveItemCls
          )}
        >
          <div className="flex items-center gap-2.5">
            <RefreshCw className="h-4 w-4 shrink-0" />
            <span>Updates</span>
          </div>
          {hasUnseenUpdate && (
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onSelectView('settings')}
          className={cn(
            'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
            activeView === 'settings' ? activeItemCls : inactiveItemCls
          )}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span>Settings</span>
        </button>
      </div>
    </aside>
  );
};
