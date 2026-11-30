import React from 'react';
import { FolderOpen, Plus } from 'lucide-react';

export type WhiteboardHomeTab = 'boards' | 'templates';

interface WhiteboardHomeHeaderProps {
  activeTab: WhiteboardHomeTab;
  onTabChange: (tab: WhiteboardHomeTab) => void;
  onOpenFile: () => void;
  onCreateBlank: () => void;
}

export const WhiteboardHomeHeader: React.FC<WhiteboardHomeHeaderProps> = ({
  activeTab,
  onTabChange,
  onOpenFile,
  onCreateBlank,
}) => {
  return (
    <header className="h-14 shrink-0 px-6 flex items-center justify-between gap-4 border-b border-outline-variant/15 select-none">
      {/* Left: Brand Wordmark + Quiet View Switch */}
      <div className="flex items-center gap-6 min-w-0">
        <div className="flex items-baseline whitespace-nowrap select-none shrink-0">
          <span className="text-[19px] font-bold tracking-tight text-on-surface">
            Solstice
          </span>
          <span className="font-caveat text-[22px] font-bold text-amber-600/90 dark:text-amber-400 ml-1 lowercase tracking-wide leading-none">
            whiteboard
          </span>
        </div>

        <nav className="flex items-center gap-5" aria-label="Whiteboard views">
          {(
            [
              { id: 'boards', label: 'Boards' },
              { id: 'templates', label: 'Templates' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative py-1 text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-on-surface'
                    : 'text-outline hover:text-on-surface-variant'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-[2px] mx-auto w-5 h-[2px] rounded-full bg-amber-400/85 dark:bg-amber-400/75" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right: Primary Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenFile}
          title="Open whiteboard file"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/25 active:scale-[0.98] transition-all cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span>Open File</span>
        </button>

        <button
          type="button"
          onClick={onCreateBlank}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100/80 dark:hover:bg-amber-900/50 text-amber-800/90 dark:text-amber-200 border border-amber-200/70 dark:border-amber-800/50 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Board</span>
        </button>
      </div>
    </header>
  );
};
