import React from 'react';
import { Plus } from 'lucide-react';
import { PhotoShapeLayer } from './engine/photoTypes';

interface PhotoLeftAssetsTabProps {
  onAddImage: () => void;
  onAddPaint: () => void;
  onAddText: (presetText?: string, fontSize?: number) => void;
  onAddShape: (kind: PhotoShapeLayer['shapeKind']) => void;
}

export const PhotoLeftAssetsTab: React.FC<PhotoLeftAssetsTabProps> = ({
  onAddImage,
  onAddPaint,
  onAddText,
  onAddShape,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar text-xs">
      <button
        type="button"
        onClick={onAddImage}
        className="w-full h-9 px-3 rounded-xl bg-fuchsia-50/80 dark:bg-fuchsia-950/35 hover:bg-fuchsia-100/80 dark:hover:bg-fuchsia-900/45 text-fuchsia-800/90 dark:text-fuchsia-200 border border-fuchsia-200/70 dark:border-fuchsia-800/45 font-medium flex items-center justify-center gap-2 transition-all cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>Add files</span>
      </button>

      <div>
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-outline mb-2">
          Elements
        </span>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'rect', label: 'Frame', preview: <div className="w-8 h-6 rounded-[4px] bg-on-surface/80" /> },
              { id: 'circle', label: 'Circle', preview: <div className="w-7 h-7 rounded-full bg-on-surface/80" /> },
              { id: 'pill', label: 'Pill', preview: <div className="w-9 h-4 rounded-full bg-on-surface/80" /> },
              { id: 'line', label: 'Line', preview: <div className="w-9 h-1 rounded-full bg-on-surface/80" /> },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onAddShape(s.id)}
              className="rounded-xl p-2.5 bg-surface-container-low/65 dark:bg-surface-container/60 hover:bg-surface-container dark:hover:bg-surface-container-high border border-outline-variant/20 dark:border-white/[0.06] flex flex-col items-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            >
              <div className="h-9 flex items-center justify-center">{s.preview}</div>
              <span className="text-[11px] font-medium text-on-surface-variant">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-outline mb-2">
          Blocks
        </span>
        <div className="space-y-1.5">
          {[
            { label: 'Headline', text: 'Headline', size: 64, cls: 'text-sm font-bold' },
            { label: 'Caption', text: 'Clean caption', size: 34, cls: 'text-xs font-medium' },
            { label: 'Paint Layer', text: '', size: 0, cls: 'text-xs font-medium' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => (item.text ? onAddText(item.text, item.size) : onAddPaint())}
              className="w-full px-3 py-2 rounded-xl bg-surface-container-low/65 dark:bg-surface-container/60 hover:bg-surface-container dark:hover:bg-surface-container-high border border-outline-variant/20 dark:border-white/[0.06] text-left flex items-center justify-between text-on-surface transition-colors cursor-pointer"
            >
              <span className={item.cls}>{item.label}</span>
              <Plus className="w-3.5 h-3.5 text-outline" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
