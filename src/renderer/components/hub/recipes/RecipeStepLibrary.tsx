import React, { useMemo, useRef, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { RecipeNodeKind } from '@shared/types/recipes';
import {
  getGroupIconWellClass,
  RECIPE_NODE_GROUPS,
  RECIPE_NODE_SPECS,
} from './recipeNodeCatalog';
import { RECIPE_NODE_ICONS } from './recipeNodeIcons';
import { cn } from '@/lib/utils';

interface RecipeStepLibraryProps {
  hasInputNode: boolean;
  hasOutputNode: boolean;
  onQuickAddNode: (kind: RecipeNodeKind) => void;
  onBeginDragStep: (kind: RecipeNodeKind, clientX: number, clientY: number) => void;
}

export const RecipeStepLibrary: React.FC<RecipeStepLibraryProps> = ({
  hasInputNode,
  hasOutputNode,
  onQuickAddNode,
  onBeginDragStep,
}) => {
  const [query, setQuery] = useState('');
  const dragStartRef = useRef<{
    kind: RecipeNodeKind;
    x: number;
    y: number;
    started: boolean;
  } | null>(null);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RECIPE_NODE_GROUPS.map((group) => {
      const items = RECIPE_NODE_SPECS.filter((spec) => {
        if (spec.group !== group.id) return false;
        if (spec.kind === 'input_files' && hasInputNode) return false;
        if (spec.kind === 'output_save' && hasOutputNode) return false;
        if (!q) return true;
        return (
          spec.label.toLowerCase().includes(q) ||
          spec.shortDesc.toLowerCase().includes(q) ||
          group.title.toLowerCase().includes(q)
        );
      });
      return { ...group, items };
    }).filter((g) => g.items.length > 0);
  }, [query, hasInputNode, hasOutputNode]);

  const handleItemPointerDown = (e: React.PointerEvent, kind: RecipeNodeKind) => {
    if (e.button !== 0) return;
    const startX = e.clientX;
    const startY = e.clientY;
    dragStartRef.current = { kind, x: startX, y: startY, started: false };

    const onMove = (ev: PointerEvent) => {
      const cur = dragStartRef.current;
      if (!cur || cur.started) return;
      if (Math.hypot(ev.clientX - cur.x, ev.clientY - cur.y) >= 7) {
        cur.started = true;
        cleanup();
        onBeginDragStep(cur.kind, ev.clientX, ev.clientY);
      }
    };

    const onUp = () => {
      const cur = dragStartRef.current;
      cleanup();
      if (cur && !cur.started) {
        onQuickAddNode(cur.kind);
      }
    };

    const cleanup = () => {
      dragStartRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <aside className="w-[244px] shrink-0 h-full bg-white dark:bg-[#232327] border-r border-slate-900/[0.06] dark:border-white/[0.05] flex flex-col select-none z-20">
      {/* Search header */}
      <div className="p-3 pb-2.5 space-y-2">
        <div className="relative flex items-center">
          <Search className="h-3.5 w-3.5 text-slate-400 dark:text-[#787886] absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search steps..."
            className="w-full h-8 pl-8 pr-7 rounded-xl bg-[#f6f8fb] dark:bg-[#1b1b1e] text-[12px] text-[#141416] dark:text-[#f2f2f6] placeholder:text-slate-400 dark:placeholder:text-[#787886] outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 transition-shadow"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 text-slate-400 hover:text-[#141416] dark:hover:text-[#f2f2f6] cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <p className="px-1 text-[10.5px] text-slate-400 dark:text-[#7a7a88]">
          Click to insert · Drag onto a wire to splice
        </p>
      </div>

      {/* Step groups */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-4">
        {grouped.length === 0 ? (
          <p className="px-2 py-6 text-center text-[11.5px] text-slate-400 dark:text-[#7a7a88]">
            No matching steps
          </p>
        ) : (
          grouped.map((group) => (
            <div key={group.id} className="space-y-1">
              <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.07em] text-slate-400 dark:text-[#787886]">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((spec) => {
                  const Icon = RECIPE_NODE_ICONS[spec.kind];
                  return (
                    <button
                      key={spec.kind}
                      type="button"
                      onPointerDown={(e) => handleItemPointerDown(e, spec.kind)}
                      className="group w-full px-2 py-2 rounded-xl text-left hover:bg-[#f6f8fb] dark:hover:bg-[#2c2c33] active:scale-[0.99] transition-all flex items-center gap-2.5 cursor-grab active:cursor-grabbing"
                    >
                      <span
                        className={cn(
                          'h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
                          getGroupIconWellClass(spec.group)
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-medium text-[#141416] dark:text-[#f2f2f6] truncate leading-tight">
                          {spec.label}
                        </p>
                        <p className="text-[10.5px] text-slate-500 dark:text-[#8d8d9b] truncate mt-0.5 leading-tight">
                          {spec.shortDesc}
                        </p>
                      </div>
                      <Plus className="h-3.5 w-3.5 text-slate-300 dark:text-[#666674] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
