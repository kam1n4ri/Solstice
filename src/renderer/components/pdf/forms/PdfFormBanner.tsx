import React from 'react';
import { Check, FileCheck2, Loader2 } from 'lucide-react';

interface PdfFormBannerProps {
  fieldCount: number;
  isDirty: boolean;
  isSaving: boolean;
  saveMsg: string | null;
  onSaveForm: (flatten: boolean) => void;
}

/** Quiet monochrome bar shown in Reader whenever a PDF contains fillable AcroForm fields. */
export const PdfFormBanner: React.FC<PdfFormBannerProps> = ({
  fieldCount,
  isDirty,
  isSaving,
  saveMsg,
  onSaveForm,
}) => {
  if (fieldCount === 0) return null;

  return (
    <div className="no-print absolute top-14 left-0 right-0 z-20 flex justify-center px-4 pointer-events-none select-none">
      <div className="pointer-events-auto inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#252529]/95 backdrop-blur-md border border-slate-900/[0.06] dark:border-transparent shadow-[0_6px_20px_-8px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] text-xs">
        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <FileCheck2 className="w-3.5 h-3.5 text-slate-500" />
          <span>
            Fillable form · {fieldCount} {fieldCount === 1 ? 'field' : 'fields'}
          </span>
        </div>

        {saveMsg && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="w-3 h-3" />
            <span>{saveMsg}</span>
          </span>
        )}

        <div className="flex items-center gap-1.5 pl-1">
          <button
            type="button"
            disabled={isSaving || !isDirty}
            onClick={() => onSaveForm(false)}
            className="h-7 px-2.5 rounded-lg bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-[11px] transition-colors inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
          >
            {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
            <span>Save Form</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSaveForm(true)}
            title="Bake filled answers permanently into a non-editable PDF copy"
            className="h-7 px-2.5 rounded-lg bg-[#f6f8fb] hover:bg-slate-200/70 dark:bg-[#313138] dark:hover:bg-[#3b3b44] text-on-surface font-medium text-[11px] transition-colors cursor-pointer disabled:opacity-45"
          >
            Flatten Copy
          </button>
        </div>
      </div>
    </div>
  );
};
