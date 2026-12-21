import React, { memo, useMemo, useState } from 'react';
import { Check, Download, Loader2, RotateCcw, Trash2 } from 'lucide-react';
import { GoogleCatalogFont, InstalledFont } from '@shared/types';
import { ensureTesterFontWeights } from './googleFontsDirectory';
import { resolveFontWeightOptions } from './fontWeightUtils';
import { cn } from '@/lib/utils';

interface HubFontCardProps {
  font: GoogleCatalogFont | InstalledFont;
  isInstalled: boolean;
  isDownloading: boolean;
  isPreinstalled?: boolean;
  showStatusPill?: boolean;
  onDownload: (name: string, category: string) => void;
  onDelete?: (id: string) => void;
  sampleText?: string;
  previewOverride?: string;
}

const CATEGORY_LABEL: Record<string, string> = {
  serif: 'SERIF',
  handwriting: 'SCRIPT',
  display: 'DISPLAY',
  monospace: 'MONO',
  'sans-serif': 'SANS',
};

/** Files-matched wide font row with sculpted stage, inline weights, and zero-lag editing. */
export const HubFontCard: React.FC<HubFontCardProps> = memo(
  ({
    font,
    isInstalled,
    isDownloading,
    isPreinstalled,
    showStatusPill = false,
    onDownload,
    onDelete,
    sampleText = 'Sphinx of black quartz, judge my vow.',
    previewOverride = '',
  }) => {
    const weightOptions = useMemo(
      () => resolveFontWeightOptions(font, isInstalled, isPreinstalled),
      [font, isInstalled, isPreinstalled]
    );

    const [fontWeight, setFontWeight] = useState<number>(() => {
      const reg = weightOptions.find((w) => w.value === 400);
      return reg ? 400 : weightOptions[0].value;
    });
    const [customText, setCustomText] = useState<string | null>(null);

    const activeText = customText !== null ? customText : previewOverride || sampleText;

    const handleSelectWeight = (weight: number) => {
      setFontWeight(weight);
      const isLocalCustom = 'source' in font && font.source === 'custom';
      if (!isPreinstalled && !isLocalCustom) {
        ensureTesterFontWeights(font.name);
      }
    };

    const handleRowInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const el = e.currentTarget;
      setCustomText(el.value);
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };

    const categoryBadge = CATEGORY_LABEL[font.category] || 'SANS';
    const tagline =
      'tagline' in font && font.tagline ? font.tagline : 'Custom installed font';

    return (
      <article
        className={cn(
          'group flex flex-col gap-3.5 p-5 rounded-2xl transition-shadow duration-150 text-on-surface',
          'bg-surface-container-lowest dark:bg-[#252529]',
          'border border-outline-variant/20 dark:border-transparent',
          'shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)]',
          'hover:shadow-[0_12px_26px_-8px_rgba(15,23,42,0.10)] dark:hover:shadow-[0_12px_28px_rgba(0,0,0,0.42)]'
        )}
      >
        {/* Top Metadata & Controls Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              aria-hidden="true"
              style={{ fontFamily: `'${font.name}', sans-serif`, fontWeight }}
              className="h-10 w-10 rounded-xl shrink-0 flex items-center justify-center text-[17px] bg-[#f6f8fb] dark:bg-[#313138] border border-outline-variant/20 dark:border-transparent text-on-surface"
            >
              Aa
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-sm text-on-surface tracking-[-0.01em] truncate">
                  {font.name}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-900/[0.045] dark:bg-[#313138] text-slate-500 dark:text-[#a2a2ae] shrink-0">
                  {categoryBadge}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-[#868692] mt-0.5 truncate max-w-lg">
                {tagline}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {customText !== null && (
              <button
                type="button"
                onClick={() => setCustomText(null)}
                title="Reset row text"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-slate-400 hover:text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}

            {weightOptions.length > 1 && (
              <div
                role="group"
                aria-label={`${font.name} weights`}
                className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-200/50 dark:bg-[#1c1c20]"
              >
                {weightOptions.map((opt) => {
                  const active = fontWeight === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelectWeight(opt.value)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer',
                        active
                          ? 'bg-surface-container-lowest dark:bg-[#34343c] text-on-surface shadow-[0_1px_2px_rgba(15,23,42,0.07)] dark:shadow-none'
                          : 'text-slate-500 dark:text-[#9696a2] hover:text-on-surface'
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {isDownloading ? (
              <span className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-medium bg-slate-900/[0.045] dark:bg-[#313138] text-on-surface-variant">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Adding...</span>
              </span>
            ) : isInstalled || isPreinstalled ? (
              <>
                {showStatusPill && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-900/[0.045] dark:bg-[#313138] text-slate-600 dark:text-[#d4d4dc]">
                    <Check className="h-3 w-3" />
                    <span>Added</span>
                  </span>
                )}
                {!isPreinstalled && onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(font.id)}
                    title="Remove font"
                    aria-label={`Remove ${font.name}`}
                    className="p-2 rounded-xl text-slate-400 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-500/15 transition-all cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => onDownload(font.name, font.category)}
                title={`Download ${font.name}`}
                className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-medium bg-surface-container-lowest dark:bg-[#313138] text-on-surface shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.24)] border border-outline-variant/25 dark:border-transparent hover:bg-white dark:hover:bg-[#3b3b44] active:scale-[0.98] transition-all cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>

        {/* Soft Recessed Specimen Stage matching Files & Workspaces card aesthetic */}
        <div className="rounded-xl bg-[#f6f8fb]/75 dark:bg-[#1c1c20] border border-outline-variant/15 dark:border-transparent px-4 py-3 focus-within:bg-white dark:focus-within:bg-[#202025] focus-within:border-outline-variant/30 dark:focus-within:border-transparent transition-colors">
          <textarea
            rows={1}
            value={activeText}
            onChange={handleRowInput}
            placeholder="Click to type and preview this font..."
            aria-label={`Preview text for ${font.name}`}
            spellCheck={false}
            style={{ fontFamily: `'${font.name}', sans-serif`, fontWeight }}
            className="w-full text-[20px] sm:text-[21px] leading-[1.42] text-on-surface bg-transparent border-0 outline-none resize-none overflow-hidden placeholder:text-slate-300 dark:placeholder:text-[#5c5c68]"
          />
        </div>
      </article>
    );
  }
);
HubFontCard.displayName = 'HubFontCard';
