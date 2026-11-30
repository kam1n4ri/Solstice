import React, { useState, useEffect } from 'react';
import { Download, Check, Trash2, Loader2 } from 'lucide-react';
import { GoogleCatalogFont, InstalledFont } from '@shared/types';

interface HubFontCardProps {
  font: GoogleCatalogFont | InstalledFont;
  isInstalled: boolean;
  isDownloading: boolean;
  isPreinstalled?: boolean;
  onDownload: () => void;
  onDelete?: () => void;
  sampleText?: string;
  previewOverride?: string;
}

const CATEGORY_LABEL: Record<string, string> = {
  serif: 'Serif',
  handwriting: 'Script',
  display: 'Display',
  monospace: 'Mono',
  'sans-serif': 'Sans',
};

export const HubFontCard: React.FC<HubFontCardProps> = ({
  font,
  isInstalled,
  isDownloading,
  isPreinstalled,
  onDownload,
  onDelete,
  sampleText = 'Sphinx of black quartz, judge my vow.',
  previewOverride = '',
}) => {
  const [text, setText] = useState<string>(previewOverride || sampleText);

  useEffect(() => {
    setText(previewOverride || sampleText);
  }, [previewOverride, sampleText]);

  const categoryBadge = CATEGORY_LABEL[font.category] || 'Sans';
  const weightsLabel = 'weights' in font ? font.weights : 'Regular, Bold';

  return (
    <article className="group flex flex-col md:flex-row md:items-center justify-between gap-4 py-5 px-3 rounded-xl hover:bg-surface-container-low/50 transition-colors text-on-surface">
      {/* Left Metadata Rail */}
      <div className="md:w-48 shrink-0">
        <h3 className="font-semibold text-sm text-on-surface tracking-tight truncate">
          {font.name}
        </h3>
        <p className="text-[11px] text-outline mt-0.5 truncate">
          {categoryBadge} &middot; {weightsLabel}
        </p>
        {'tagline' in font && (
          <p className="text-[11px] text-on-surface-variant/80 mt-0.5 truncate">
            {font.tagline}
          </p>
        )}
      </div>

      {/* Center Open Type Specimen */}
      <div className="flex-1 min-w-0">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label={`Preview ${font.name}`}
          style={{ fontFamily: `'${font.name}', sans-serif` }}
          className="w-full px-2 py-1 -mx-2 rounded-lg bg-transparent text-[22px] sm:text-[26px] leading-snug text-on-surface hover:bg-surface-container-low/70 focus:bg-surface-container-lowest focus:outline-none transition-colors truncate"
        />
      </div>

      {/* Right Status / Action */}
      <div className="shrink-0 flex items-center gap-1.5 md:justify-end">
        {isDownloading ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] text-on-surface-variant bg-surface-container-low border border-outline-variant/25">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Adding...</span>
          </span>
        ) : isInstalled || isPreinstalled ? (
          <>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/40 select-none">
              <Check className="h-3 w-3" />
              <span>{isPreinstalled ? 'Built-in' : 'Installed'}</span>
            </span>
            {!isPreinstalled && onDelete && (
              <button
                type="button"
                onClick={onDelete}
                title="Remove font"
                aria-label={`Remove ${font.name}`}
                className="p-1.5 rounded-lg text-outline opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 transition-all cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={onDownload}
            title={`Download ${font.name}`}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/30 transition-colors cursor-pointer"
          >
            <Download className="h-3 w-3" />
            <span>Add</span>
          </button>
        )}
      </div>
    </article>
  );
};
