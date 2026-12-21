import React, { useLayoutEffect, useRef, useState } from 'react';
import { Home, LayoutTemplate } from 'lucide-react';
import { cn } from '@/lib/utils';

export type WhiteboardHomeTab = 'home' | 'templates';

interface WhiteboardHomeSidebarProps {
  activeTab: WhiteboardHomeTab;
  onTabChange: (tab: WhiteboardHomeTab) => void;
}

const NAV_ITEMS: Array<{
  id: WhiteboardHomeTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
];

/** Left navigation rail for Solstice Whiteboard matching Hub, PDF & Docs' gliding pill indicator. */
export const WhiteboardHomeSidebar: React.FC<WhiteboardHomeSidebarProps> = ({
  activeTab,
  onTabChange,
}) => {
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 0,
    visible: false,
  });

  useLayoutEffect(() => {
    const btn = itemRefs.current[activeTab];
    if (!btn) {
      setIndicator((prev) => ({ ...prev, visible: false }));
      return;
    }
    setIndicator({ top: btn.offsetTop, height: btn.offsetHeight, visible: true });
  }, [activeTab]);

  return (
    <aside className="w-60 shrink-0 h-screen flex flex-col justify-between px-3 py-4 select-none font-sans">
      <div className="space-y-6 overflow-y-auto">
        <div className="px-3 pt-1 pb-1">
          <div className="flex items-baseline select-none">
            <span className="text-[19px] font-bold tracking-tight text-on-surface">
              Solstice
            </span>
            <span className="font-caveat text-2xl font-bold text-[#b87d2e] dark:text-[#e6b96c] ml-1.5 lowercase tracking-wide leading-none">
              whiteboard
            </span>
          </div>
        </div>

        <nav className="relative space-y-1">
          {indicator.visible && (
            <span
              aria-hidden="true"
              style={{ top: indicator.top, height: indicator.height }}
              className="solstice-sidebar-pill pointer-events-none absolute left-0 right-0 rounded-xl bg-surface-container-lowest dark:bg-[#2a2a30] border border-outline-variant/25 dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.35)] transition-all duration-250 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
            />
          )}

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={cn(
                  'relative z-10 w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all duration-150 text-xs cursor-pointer active:scale-[0.98]',
                  active
                    ? 'text-on-surface font-medium'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/50'
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};
