import React, { useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { MenuItem } from './DocsMenuTypes';
import { cn } from '@/lib/utils';

interface DocsMenuDropdownProps {
  items: MenuItem[];
  onClose: () => void;
  className?: string;
}

/** Hub-matched frosted dropdown menu for Docs Header & MenuBar. */
export const DocsMenuDropdown: React.FC<DocsMenuDropdownProps> = ({
  items,
  onClose,
  className,
}) => {
  const [activeSubmenuId, setActiveSubmenuId] = useState<string | null>(null);

  return (
    <div
      className={cn(
        'min-w-[220px] rounded-2xl border border-outline-variant/25 dark:border-white/[0.08] bg-white/95 dark:bg-[#1c1d21]/95 backdrop-blur-xl p-1.5 shadow-[0_18px_40px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.48)] text-xs select-none z-50 text-on-surface animate-in fade-in zoom-in-95 duration-100',
        className
      )}
    >
      {items.map((item) => {
        if (item.divider) {
          return (
            <div
              key={item.id}
              className="my-1 border-t border-slate-900/[0.06] dark:border-white/[0.08]"
            />
          );
        }

        const hasSubmenu = item.submenu && item.submenu.length > 0;
        const isSubmenuOpen = activeSubmenuId === item.id;

        return (
          <div
            key={item.id}
            className="relative"
            onMouseEnter={() => setActiveSubmenuId(hasSubmenu ? item.id : null)}
          >
            <button
              type="button"
              disabled={item.disabled}
              onClick={() => {
                if (hasSubmenu) return;
                if (item.onClick) {
                  item.onClick();
                  onClose();
                }
              }}
              className={cn(
                'w-full flex items-center justify-between px-2.5 py-1.5 text-left transition-colors rounded-xl',
                item.disabled
                  ? 'opacity-40 cursor-not-allowed text-outline'
                  : 'hover:bg-slate-100/85 dark:hover:bg-white/[0.07] text-on-surface cursor-pointer'
              )}
            >
              <div className="flex items-center gap-2">
                <span className="w-4 flex items-center justify-center shrink-0 text-slate-500 dark:text-slate-400">
                  {item.checked ? (
                    <Check className="h-3.5 w-3.5 text-on-surface" />
                  ) : (
                    item.icon
                  )}
                </span>
                <span>{item.label}</span>
              </div>

              <div className="flex items-center gap-2 pl-4">
                {item.shortcut && (
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                    {item.shortcut}
                  </span>
                )}
                {hasSubmenu && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
              </div>
            </button>

            {hasSubmenu && isSubmenuOpen && (
              <div className="absolute left-full top-0 ml-1 z-50">
                <DocsMenuDropdown
                  items={item.submenu!}
                  onClose={onClose}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
