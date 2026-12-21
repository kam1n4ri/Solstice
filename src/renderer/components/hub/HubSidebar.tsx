import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Home,
  FolderOpen,
  RefreshCw,
  Layers,
  Settings,
  Workflow,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type HubViewId = 'apps' | 'files' | 'recipes' | 'fonts' | 'updates' | 'settings';

interface HubSidebarProps {
  activeView: HubViewId;
  onSelectView: (view: HubViewId) => void;
  hasUnseenUpdate?: boolean;
}

const PRIMARY_ITEMS: Array<{
  id: HubViewId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'apps', label: 'Home', icon: Home },
  { id: 'files', label: 'Files & Workspaces', icon: FolderOpen },
  { id: 'recipes', label: 'Recipes', icon: Workflow },
  { id: 'fonts', label: 'Library', icon: Layers },
];

export const HubSidebar: React.FC<HubSidebarProps> = ({
  activeView,
  onSelectView,
  hasUnseenUpdate = false,
}) => {
  const navRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 0,
    visible: false,
  });

  useLayoutEffect(() => {
    const btn = itemRefs.current[activeView];
    if (!btn) {
      setIndicator((prev) => ({ ...prev, visible: false }));
      return;
    }
    setIndicator({ top: btn.offsetTop, height: btn.offsetHeight, visible: true });
  }, [activeView]);

  const utilityActiveCls =
    'solstice-sidebar-pill bg-surface-container-lowest dark:bg-[#26262b] text-on-surface font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)] border border-outline-variant/25 dark:border-transparent active:scale-[0.98]';
  const utilityInactiveCls =
    'text-on-surface-variant hover:bg-surface-container/60 dark:hover:bg-white/[0.045] hover:text-on-surface border border-transparent active:scale-[0.98]';

  return (
    <aside className="w-60 shrink-0 h-screen flex flex-col justify-between px-3 py-4 select-none">
      <div className="space-y-6 overflow-y-auto">
        <div className="px-3 pt-1 pb-1">
          <span className="text-[19px] tracking-tight font-bold text-on-surface">
            Solstice
          </span>
        </div>

        {/* Primary Navigation with Gliding Pill Indicator */}
        <nav ref={navRef} className="relative space-y-1">
          {indicator.visible && (
            <span
              aria-hidden="true"
              style={{ top: indicator.top, height: indicator.height }}
              className="solstice-sidebar-pill pointer-events-none absolute left-0 right-0 rounded-xl bg-surface-container-lowest dark:bg-[#26262b] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.3)] transition-all duration-250 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            />
          )}

          {PRIMARY_ITEMS.map((item) => {
            const IconComp = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={cn(
                  'relative z-10 w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all duration-150 text-xs cursor-pointer active:scale-[0.98]',
                  active
                    ? 'text-on-surface font-medium'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/50 dark:hover:bg-white/[0.045]'
                )}
              >
                <IconComp className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Utility Links: Updates & Settings */}
      <div className="pt-3 border-t border-outline-variant/15 dark:border-white/[0.06] space-y-1">
        <button
          type="button"
          onClick={() => onSelectView('updates')}
          className={cn(
            'w-full flex items-center justify-between px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
            activeView === 'updates' ? utilityActiveCls : utilityInactiveCls
          )}
        >
          <div className="flex items-center gap-2.5">
            <RefreshCw className="h-4 w-4 shrink-0" />
            <span>Updates</span>
          </div>
          {hasUnseenUpdate && <span className="h-2 w-2 rounded-full bg-emerald-500" />}
        </button>

        <button
          type="button"
          onClick={() => onSelectView('settings')}
          className={cn(
            'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all text-xs cursor-pointer',
            activeView === 'settings' ? utilityActiveCls : utilityInactiveCls
          )}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span>Settings</span>
        </button>
      </div>
    </aside>
  );
};
