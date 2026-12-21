import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { RecipeNodeKind } from '@shared/types/recipes';
import { getGroupIconWellClass, RecipeNodeSpec } from './recipeNodeCatalog';
import { RECIPE_NODE_ICONS } from './recipeNodeIcons';
import { cn } from '@/lib/utils';

interface RecipeQuickAddPopoverProps {
  x: number;
  y: number;
  title: string;
  specs: RecipeNodeSpec[];
  onPick: (kind: RecipeNodeKind) => void;
  onClose: () => void;
}

export const RecipeQuickAddPopover: React.FC<RecipeQuickAddPopoverProps> = ({
  x,
  y,
  title,
  specs,
  onPick,
  onClose,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    inputRef.current?.focus();
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return specs;
    return specs.filter(
      (s) =>
        s.label.toLowerCase().includes(q) || s.shortDesc.toLowerCase().includes(q)
    );
  }, [specs, query]);

  return (
    <div
      ref={ref}
      onPointerDown={(e) => e.stopPropagation()}
      style={{ left: x, top: y }}
      className="absolute z-50 w-[268px] rounded-2xl bg-white/95 dark:bg-[#27272d]/95 backdrop-blur-xl border border-slate-900/[0.08] dark:border-transparent shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_22px_54px_rgba(0,0,0,0.65)] p-2 space-y-1.5"
    >
      <div className="px-2 pt-1 flex items-center justify-between">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-400 dark:text-[#868694]">
          {title}
        </span>
        <span className="text-[10px] text-slate-400 dark:text-[#767682]">
          {filtered.length} compatible
        </span>
      </div>

      {specs.length > 4 && (
        <div className="relative px-1">
          <Search className="h-3.5 w-3.5 text-slate-400 dark:text-[#787886] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter steps..."
            className="w-full h-7.5 pl-7 pr-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#1c1c20] text-[11.5px] text-[#141416] dark:text-[#f2f2f6] placeholder:text-slate-400 dark:placeholder:text-[#767684] outline-none"
          />
        </div>
      )}

      <div className="max-h-[260px] overflow-y-auto space-y-0.5">
        {filtered.length === 0 ? (
          <p className="px-2.5 py-4 text-center text-[11.5px] text-slate-400 dark:text-[#848492]">
            No compatible steps here
          </p>
        ) : (
          filtered.map((spec) => {
            const Icon = RECIPE_NODE_ICONS[spec.kind];
            return (
              <button
                key={spec.kind}
                type="button"
                onClick={() => {
                  onPick(spec.kind);
                  onClose();
                }}
                className="w-full px-2 py-1.5 rounded-xl text-left hover:bg-[#f6f8fb] dark:hover:bg-[#32323a] transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <span
                  className={cn(
                    'h-7 w-7 rounded-lg flex items-center justify-center shrink-0',
                    getGroupIconWellClass(spec.group)
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-medium text-[#141416] dark:text-[#f2f2f6] truncate">
                    {spec.label}
                  </p>
                  <p className="text-[10.5px] text-slate-500 dark:text-[#9292a0] truncate">
                    {spec.shortDesc}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
