import React from 'react';
import { X } from 'lucide-react';
import { HoldButton } from '@/components/ui/hold-button';

interface RecipeDeleteModalProps {
  recipeName: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const RecipeDeleteModal: React.FC<RecipeDeleteModalProps> = ({
  recipeName,
  onCancel,
  onConfirm,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 dark:bg-black/55 backdrop-blur-[2px] p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.08] dark:border-transparent shadow-[0_24px_60px_-12px_rgba(15,23,42,0.18)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.6)] p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#141416] dark:text-[#f2f2f6]">Delete Recipe</h2>
            <p className="text-xs text-slate-500 dark:text-[#9696a2] mt-1 leading-relaxed">
              Remove <span className="font-medium text-[#141416] dark:text-[#f2f2f6]">{recipeName}</span>? Any files it already created will stay safe.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-slate-400 dark:text-[#868692] hover:text-[#141416] dark:hover:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 px-3.5 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#313138] dark:hover:bg-[#3b3b44] text-xs font-medium text-[#141416] dark:text-[#f2f2f6] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <HoldButton
            variant="rose"
            holdDuration={900}
            label="Hold to Delete"
            onComplete={onConfirm}
            className="h-9 px-4 text-xs"
          />
        </div>
      </div>
    </div>
  );
};
