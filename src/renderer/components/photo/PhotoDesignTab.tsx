import React from 'react';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  FlipHorizontal,
  FlipVertical,
  Maximize2,
} from 'lucide-react';
import { PhotoBlendMode, PhotoLayer } from './engine/photoTypes';
import { BLEND_MODES } from './engine/photoDefaults';

interface PhotoDesignTabProps {
  selectedLayer: PhotoLayer | null;
  installedFonts: string[];
  onUpdateLayer: (id: string, updater: (l: PhotoLayer) => PhotoLayer, record?: boolean) => void;
  onQuickAction: (action: 'center-h' | 'center-v' | 'flip-x' | 'flip-y' | 'fit') => void;
}

export const PhotoDesignTab: React.FC<PhotoDesignTabProps> = ({
  selectedLayer,
  installedFonts,
  onUpdateLayer,
  onQuickAction,
}) => {
  if (!selectedLayer) {
    return (
      <div className="p-5 text-xs text-outline text-center mt-8">
        No active layer selected
      </div>
    );
  }

  const update = (fn: (l: PhotoLayer) => PhotoLayer, record = true) =>
    onUpdateLayer(selectedLayer.id, fn, record);
  const fonts = Array.from(new Set(['Inter', 'Georgia', 'Caveat', 'monospace', ...installedFonts]));

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar text-xs select-none">
      {/* Position & Size */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-on-surface">Transform</span>
          <div className="flex items-center gap-0.5">
            {(
              [
                { id: 'center-h', title: 'Center H', icon: AlignHorizontalJustifyCenter },
                { id: 'center-v', title: 'Center V', icon: AlignVerticalJustifyCenter },
                { id: 'flip-x', title: 'Flip H', icon: FlipHorizontal },
                { id: 'flip-y', title: 'Flip V', icon: FlipVertical },
                { id: 'fit', title: 'Fit Canvas', icon: Maximize2 },
              ] as const
            ).map(({ id, title, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onQuickAction(id)}
                title={title}
                className="p-1 rounded-md text-outline hover:text-on-surface hover:bg-surface-container cursor-pointer"
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { label: 'X', value: selectedLayer.x, onChange: (v: number) => update((l) => ({ ...l, x: v })) },
              { label: 'Y', value: selectedLayer.y, onChange: (v: number) => update((l) => ({ ...l, y: v })) },
              { label: 'W', value: selectedLayer.width, onChange: (v: number) => update((l) => ({ ...l, width: Math.max(24, v) })) },
              { label: 'H', value: selectedLayer.height, onChange: (v: number) => update((l) => ({ ...l, height: Math.max(24, v) })) },
            ] as const
          ).map((field) => (
            <label
              key={field.label}
              className="h-7 px-2 rounded-lg bg-surface-container-low/80 dark:bg-surface-container/70 border border-outline-variant/25 dark:border-white/[0.07] flex items-center justify-between gap-1.5"
            >
              <span className="text-[10px] font-medium text-outline">{field.label}</span>
              <input
                type="number"
                value={Math.round(field.value)}
                onChange={(e) => field.onChange(Number(e.target.value) || 0)}
                className="w-full text-right font-mono text-[11px] text-on-surface bg-transparent focus:outline-none"
              />
            </label>
          ))}
        </div>

        <label className="h-7 px-2 rounded-lg bg-surface-container-low/80 dark:bg-surface-container/70 border border-outline-variant/25 dark:border-white/[0.07] flex items-center justify-between gap-2">
          <span className="text-[10px] font-medium text-outline">Rotate</span>
          <div className="flex items-center gap-1">
            <input
              type="number"
              value={Math.round(selectedLayer.rotation)}
              onChange={(e) => update((l) => ({ ...l, rotation: Number(e.target.value) || 0 }))}
              className="w-14 text-right font-mono text-[11px] text-on-surface bg-transparent focus:outline-none"
            />
            <span className="text-[10px] text-outline">°</span>
          </div>
        </label>
      </div>

      {/* Blend & Opacity */}
      <div className="pt-3 border-t border-outline-variant/15 dark:border-white/[0.06] space-y-2.5">
        <span className="block text-[11px] font-semibold text-on-surface">Appearance</span>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-on-surface-variant">Blend</span>
          <select
            value={selectedLayer.blendMode}
            onChange={(e) => update((l) => ({ ...l, blendMode: e.target.value as PhotoBlendMode }))}
            className="h-7 px-2 rounded-lg bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/25 dark:border-white/[0.07] text-xs text-on-surface focus:outline-none"
          >
            {BLEND_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-on-surface-variant shrink-0">Opacity</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(selectedLayer.opacity * 100)}
            onChange={(e) => update((l) => ({ ...l, opacity: Number(e.target.value) / 100 }), false)}
            onMouseUp={() => update((l) => ({ ...l }), true)}
            className="flex-1 accent-fuchsia-600/80 dark:accent-fuchsia-300"
          />
          <span className="w-10 text-right font-mono text-[11px] text-on-surface bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/20 rounded-md px-1.5 py-0.5">
            {Math.round(selectedLayer.opacity * 100)}%
          </span>
        </div>
      </div>

      {/* Text Layer */}
      {selectedLayer.kind === 'text' && (
        <div className="pt-3 border-t border-outline-variant/15 dark:border-white/[0.06] space-y-2.5">
          <span className="block text-[11px] font-semibold text-on-surface">Text</span>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={selectedLayer.fontFamily.split(',')[0].replace(/['"]/g, '').trim()}
              onChange={(e) =>
                update((l) => (l.kind === 'text' ? { ...l, fontFamily: `${e.target.value}, sans-serif` } : l))
              }
              className="h-7 px-2 rounded-lg bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/25 dark:border-white/[0.07] text-[11px] text-on-surface focus:outline-none"
            >
              {fonts.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <input
              type="number"
              min={10}
              max={240}
              value={selectedLayer.fontSize}
              onChange={(e) =>
                update((l) =>
                  l.kind === 'text' ? { ...l, fontSize: Math.max(10, Number(e.target.value) || 24) } : l
                )
              }
              className="h-7 px-2 rounded-lg bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/25 dark:border-white/[0.07] text-right font-mono text-[11px] text-on-surface"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 px-2 h-7 rounded-lg bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/25 flex-1 cursor-pointer">
              <input
                type="color"
                value={selectedLayer.color}
                onChange={(e) =>
                  update((l) => (l.kind === 'text' ? { ...l, color: e.target.value } : l))
                }
                className="w-4 h-4 border-0 bg-transparent p-0 cursor-pointer"
              />
              <span className="font-mono text-[10px] uppercase text-on-surface">{selectedLayer.color}</span>
            </label>

            <div className="flex items-center gap-0.5 bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/25 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() =>
                  update((l) => (l.kind === 'text' ? { ...l, fontWeight: l.fontWeight >= 700 ? 400 : 700 } : l))
                }
                className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                  selectedLayer.fontWeight >= 700 ? 'bg-surface-container-lowest dark:bg-surface-container-high text-on-surface shadow-2xs' : 'text-outline'
                }`}
              >
                B
              </button>
              {(['left', 'center', 'right'] as const).map((align) => {
                const Icon = align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
                return (
                  <button
                    key={align}
                    type="button"
                    onClick={() => update((l) => (l.kind === 'text' ? { ...l, textAlign: align } : l))}
                    className={`p-1 rounded-md cursor-pointer ${
                      selectedLayer.textAlign === align ? 'bg-surface-container-lowest dark:bg-surface-container-high text-on-surface shadow-2xs' : 'text-outline'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Shape Layer */}
      {selectedLayer.kind === 'shape' && (
        <div className="pt-3 border-t border-outline-variant/15 dark:border-white/[0.06] space-y-2.5">
          <span className="block text-[11px] font-semibold text-on-surface">Shape</span>
          <label className="flex items-center justify-between gap-2 px-2 h-7 rounded-lg bg-surface-container-low/80 dark:bg-surface-container border border-outline-variant/25 cursor-pointer">
            <span className="text-[11px] text-on-surface-variant">Fill</span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] uppercase text-on-surface">{selectedLayer.fillColor}</span>
              <input
                type="color"
                value={selectedLayer.fillColor === 'transparent' ? '#18181b' : selectedLayer.fillColor}
                onChange={(e) =>
                  update((l) => (l.kind === 'shape' ? { ...l, fillColor: e.target.value } : l))
                }
                className="w-4 h-4 border-0 bg-transparent p-0 cursor-pointer"
              />
            </div>
          </label>
          {selectedLayer.shapeKind === 'rect' && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-on-surface-variant shrink-0">Radius</span>
              <input
                type="range"
                min={0}
                max={80}
                value={selectedLayer.cornerRadius}
                onChange={(e) =>
                  update((l) =>
                    l.kind === 'shape' ? { ...l, cornerRadius: Number(e.target.value) } : l
                  )
                }
                className="flex-1 accent-fuchsia-600/80 dark:accent-fuchsia-300"
              />
              <span className="w-8 text-right font-mono text-[10px] text-on-surface">{selectedLayer.cornerRadius}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
