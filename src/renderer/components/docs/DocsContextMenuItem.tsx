import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DocsContextMenuItemProps {
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  checked?: boolean;
  disabled?: boolean;
  isDestructive?: boolean;
  onClick: () => void;
}

export const DocsContextMenuItem: React.FC<DocsContextMenuItemProps> = ({
  label,
  icon,
  shortcut,
  checked,
  disabled,
  isDestructive,
  onClick,
}) => {
  return (
    <button
      type="button"
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) {
          onClick();
        }
      }}
      className={cn(
        'w-full flex items-center justify-between px-2.5 py-1.5 text-left text-xs transition-colors rounded-xl cursor-pointer group',
        disabled
          ? 'opacity-35 cursor-not-allowed text-slate-400 select-none'
          : isDestructive
          ? 'text-rose-600/90 dark:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-950/40'
          : 'text-on-surface hover:bg-slate-100/85 dark:hover:bg-white/[0.07]'
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={cn(
            'w-4 h-4 flex items-center justify-center shrink-0 transition-colors',
            checked ? 'text-on-surface' : 'text-slate-400 group-hover:text-on-surface'
          )}
        >
          {checked ? <Check className="h-3.5 w-3.5 text-on-surface stroke-[2.25]" /> : icon}
        </span>
        <span className="truncate">{label}</span>
      </div>

      {shortcut && (
        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono tracking-tight shrink-0 pl-3">
          {shortcut}
        </span>
      )}
    </button>
  );
};

export const DocsContextMenuDivider: React.FC = () => (
  <div className="my-1 border-t border-slate-900/[0.06] dark:border-white/[0.08]" />
);

export const DocsContextMenuSection: React.FC<{ title: string }> = ({ title }) => (
  <div className="px-2.5 pt-1.5 pb-0.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider select-none">
    {title}
  </div>
);
