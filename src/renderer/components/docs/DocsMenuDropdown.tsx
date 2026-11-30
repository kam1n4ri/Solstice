import React, { useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { MenuItem } from './DocsMenuTypes';
import { cn } from '@/lib/utils';

interface DocsMenuDropdownProps {
  items: MenuItem[];
  onClose: () => void;
  className?: string;
}

export const DocsMenuDropdown: React.FC<DocsMenuDropdownProps> = ({
  items,
  onClose,
  className,
}) => {
  const [activeSubmenuId, setActiveSubmenuId] = useState<string | null>(null);

  return (
    <div
      className={cn(
        'min-w-[220px] rounded-xl border border-outline-variant/30 bg-surface-container-lowest/95 backdrop-blur-md py-1.5 shadow-xl text-xs select-none z-50 text-on-surface animate-in fade-in duration-100',
        className
      )}
    >
      {items.map((item) => {
        if (item.divider) {
          return <div key={item.id} className="my-1 border-t border-outline-variant/15" />;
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
                'w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors rounded-lg mx-0',
                item.disabled
                  ? 'opacity-40 cursor-not-allowed text-outline'
                  : 'hover:bg-blue-50/70 dark:hover:bg-blue-950/40 hover:text-blue-700 dark:hover:text-blue-300 text-on-surface cursor-pointer'
              )}
            >
              <div className="flex items-center gap-2">
                <span className="w-4 flex items-center justify-center shrink-0">
                  {item.checked ? (
                    <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  ) : (
                    item.icon
                  )}
                </span>
                <span>{item.label}</span>
              </div>

              <div className="flex items-center gap-2 pl-4">
                {item.shortcut && (
                  <span className="text-[10px] text-outline font-mono">
                    {item.shortcut}
                  </span>
                )}
                {hasSubmenu && <ChevronRight className="h-3.5 w-3.5 opacity-60" />}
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
