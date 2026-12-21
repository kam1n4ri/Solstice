import React, { useState } from 'react';
import { Image as ImageIcon, RotateCcw } from 'lucide-react';
import { GalleryUrlInfo } from '@shared/types/toolbox';

interface PhotoPreviewCardProps {
  info: GalleryUrlInfo;
  disabled?: boolean;
  onChangeLink: () => void;
}

export const PhotoPreviewCard: React.FC<PhotoPreviewCardProps> = ({
  info,
  disabled = false,
  onChangeLink,
}) => {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const countLabel = info.hasMore
    ? `${info.itemCount}+ photos`
    : `${info.itemCount} ${info.itemCount === 1 ? 'photo' : 'photos'}`;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-[15px] font-semibold text-on-surface leading-snug line-clamp-2">
            {info.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {[info.site, info.author, countLabel].filter(Boolean).join(' · ')}
          </p>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onChangeLink}
          className="h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] disabled:opacity-40 text-xs font-medium text-on-surface inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Change Link</span>
        </button>
      </div>

      {/* Crisp preview strip of detected photos */}
      {info.previewItems.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {info.previewItems.slice(0, 6).map((item) => {
            const broken = Boolean(failedUrls[item.url]);
            const dims =
              item.width && item.height ? `${item.width}×${item.height}` : item.extension?.toUpperCase();
            return (
              <div
                key={item.index}
                className="relative aspect-square rounded-xl bg-[#edf8f4] dark:bg-[#1d2d26] overflow-hidden flex items-center justify-center"
              >
                {!broken ? (
                  <img
                    src={item.url}
                    alt={item.filename}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedUrls((p) => ({ ...p, [item.url]: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 p-2 text-center">
                    <ImageIcon className="h-4 w-4 text-slate-400" />
                    <span className="text-[9.5px] text-slate-500 truncate max-w-full">
                      {item.extension?.toUpperCase() || `#${item.index}`}
                    </span>
                  </div>
                )}

                {dims && !broken && (
                  <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-[#141416]/70 text-white text-[9px] tabular-nums">
                    {dims}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
