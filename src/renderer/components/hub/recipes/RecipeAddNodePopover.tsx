import React, { useEffect, useRef } from 'react';
import { RecipeNodeKind } from '@shared/types/recipes';
import { RECIPE_NODE_SPECS, RecipeNodeSpec } from './recipeNodeCatalog';

interface RecipeAddNodePopoverProps {
  hasInputNode: boolean;
  hasOutputNode: boolean;
  onAddNode: (kind: RecipeNodeKind) => void;
  onClose: () => void;
}

const GROUPS: Array<{ id: RecipeNodeSpec['group']; title: string }> = [
  { id: 'convert', title: 'Convert' },
  { id: 'pdf', title: 'PDF Steps' },
  { id: 'io', title: 'Input & Output' },
];

export const RecipeAddNodePopover: React.FC<RecipeAddNodePopoverProps> = ({
  hasInputNode,
  hasOutputNode,
  onAddNode,
  onClose,
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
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

  return (
    <div
      ref={ref}
      className="absolute left-0 top-full mt-2 w-[300px] max-h-[420px] overflow-y-auto rounded-2xl bg-white/95 backdrop-blur-xl border border-slate-900/[0.08] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.18)] p-2 z-40 space-y-2.5"
    >
      {GROUPS.map((group) => {
        const items = RECIPE_NODE_SPECS.filter((s) => s.group === group.id).filter((s) => {
          if (s.kind === 'input_files' && hasInputNode) return false;
          if (s.kind === 'output_save' && hasOutputNode) return false;
          return true;
        });
        if (items.length === 0) return null;

        return (
          <div key={group.id} className="space-y-0.5">
            <p className="px-2.5 pt-1 pb-0.5 text-[10.5px] font-medium text-slate-400 uppercase tracking-wider">
              {group.title}
            </p>
            {items.map((spec) => (
              <button
                key={spec.kind}
                type="button"
                onClick={() => {
                  onAddNode(spec.kind);
                  onClose();
                }}
                className="w-full px-2.5 py-2 rounded-xl text-left hover:bg-[#f6f8fb] transition-colors cursor-pointer"
              >
                <p className="text-[12.5px] font-medium text-[#141416]">{spec.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{spec.shortDesc}</p>
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
};
