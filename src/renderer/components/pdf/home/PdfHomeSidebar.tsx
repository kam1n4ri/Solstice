import React from 'react';
import { Home, Layers } from 'lucide-react';
import { cn } from '@/lib/utils';

export type PdfHomeTab = 'home' | 'tools';

interface PdfHomeSidebarProps {
  activeTab: PdfHomeTab;
  onTabChange: (tab: PdfHomeTab) => void;
}

export const PdfHomeSidebar: React.FC<PdfHomeSidebarProps> = ({
  activeTab,
  onTabChange,
}) => {
  const activeItemCls =
    'bg-surface-container-lowest dark:bg-surface-container text-on-surface font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_14px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.05)] border border-outline-variant/25 dark:border-white/[0.09] active:scale-[0.98]';
  const inactiveItemCls =
    'text-on-surface-variant hover:bg-surface-container/60 hover:text-on-surface border border-transparent active:scale-[0.98]';

  return (
    <aside className="w-56 shrink-0 h-full flex flex-col px-3 py-4 select-none font-sans">
      {/* Brand Wordmark */}
      <div className="px-3 pt-1 pb-6">
        <div className="flex items-baseline select-none">
          <span className="text-[19px] font-bold tracking-tight text-on-surface">
            Solstice
          </span>
          <span className="font-caveat text-2xl font-bold text-rose-500/90 dark:text-rose-400 ml-1.5 lowercase tracking-wide leading-none">
            pdf
          </span>
        </div>
      </div>

      {/* Navigation Pills */}
      <nav className="space-y-1 flex-1">
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className={cn(
            'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all cursor-pointer',
            activeTab === 'home' ? activeItemCls : inactiveItemCls
          )}
        >
          <Home className={cn('w-4 h-4 shrink-0', activeTab === 'home' && 'text-rose-500/90 dark:text-rose-400')} />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('tools')}
          className={cn(
            'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all cursor-pointer',
            activeTab === 'tools' ? activeItemCls : inactiveItemCls
          )}
        >
          <Layers className={cn('w-4 h-4 shrink-0', activeTab === 'tools' && 'text-rose-500/90 dark:text-rose-400')} />
          <span>Tools</span>
        </button>
      </nav>
    </aside>
  );
};
