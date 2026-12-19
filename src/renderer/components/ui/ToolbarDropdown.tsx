import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ToolbarDropdownOption<T extends string | number = string> {
  value: T;
  label: string;
  previewClass?: string;
  previewStyle?: React.CSSProperties;
  badge?: string;
}

export interface ToolbarDropdownProps<T extends string | number = string> {
  value: T;
  options: ToolbarDropdownOption<T>[];
  onChange: (value: T) => void;
  title?: string;
  triggerLabel?: string;
  triggerClass?: string;
  menuClass?: string;
  maxMenuHeight?: string;
}

export function ToolbarDropdown<T extends string | number = string>({
  value,
  options,
  onChange,
  title,
  triggerLabel,
  triggerClass,
  menuClass,
  maxMenuHeight = 'max-h-[320px]',
}: ToolbarDropdownProps<T>): React.ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const activeOption = options.find((opt) => opt.value === value);
  const displayLabel = triggerLabel || activeOption?.label || String(value);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        title={title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer select-none',
          isOpen
            ? 'bg-slate-900/[0.08] dark:bg-white/[0.11] text-on-surface'
            : 'hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]',
          triggerClass
        )}
      >
        <span style={activeOption?.previewStyle} className="truncate">
          {displayLabel}
        </span>
        <ChevronDown
          className={cn(
            'h-2.5 w-2.5 opacity-60 shrink-0 transition-transform duration-150',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen && (
        <div
          className={cn(
            'absolute top-full left-0 mt-1.5 p-1.5 bg-white/95 dark:bg-[#1c1d21]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-white/[0.08] rounded-2xl shadow-[0_18px_40px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.48)] z-50 text-xs flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100 overflow-y-auto text-on-surface',
            maxMenuHeight,
            menuClass || 'min-w-[140px]'
          )}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-left transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-slate-900/[0.07] dark:bg-white/[0.10] text-on-surface font-medium'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07]'
                )}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    style={opt.previewStyle}
                    className={cn('truncate', opt.previewClass)}
                  >
                    {opt.label}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {opt.badge && (
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 bg-slate-900/[0.045] dark:bg-white/[0.07] px-1.5 py-0.5 rounded-md font-normal">
                      {opt.badge}
                    </span>
                  )}
                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 text-on-surface shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
