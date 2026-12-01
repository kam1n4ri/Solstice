import React from 'react';
import {
  Home,
  FolderOpen,
  RefreshCw,
  Layers,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type HubViewId = 'apps' | 'files' | 'fonts' | 'updates' | 'settings';

interface HubSidebarProps {
  activeView: HubViewId;
  onSelectView: (view: HubViewId) => void;
  hasUnseenUpdate?: boolean;
}

export const HubSidebar: React.FC<HubSidebarProps> = ({
  activeView,
  onSelectView,
  hasUnseenUpdate = false,
}) => {
  const activeItemCls =
    'bg-surface-container-lowest dark:bg-surface-container text-on-surface font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.05)] border border-outline-variant/25 dark:border-white/[0.09] active:scale-[0.98]';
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
            onClick={() => onSelectView('apps')}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
              activeView === 'apps' ? activeItemCls : inactiveItemCls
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
