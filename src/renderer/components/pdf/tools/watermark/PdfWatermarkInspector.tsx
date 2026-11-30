import React from 'react';
import { Type, Image as ImageIcon, Crosshair } from 'lucide-react';
import { WatermarkOptions, WATERMARK_COLORS } from './PdfWatermarkTypes';
import { PdfWatermarkContentOptions } from './PdfWatermarkContentOptions';
import { PdfWatermarkRotationSection } from './PdfWatermarkRotationSection';

interface PdfWatermarkInspectorProps {
  options: WatermarkOptions;
  onChangeOptions: (updater: (prev: WatermarkOptions) => WatermarkOptions) => void;
  totalPages: number;
}

export const PdfWatermarkInspector: React.FC<PdfWatermarkInspectorProps> = ({
  options,
  onChangeOptions,
  totalPages,
}) => {
  return (
    <aside className="w-80 border-l border-outline-variant/20 bg-surface-container-lowest flex flex-col h-full overflow-y-auto select-none p-5 space-y-5 custom-scrollbar font-sans">
      {/* 1. Header Segmented Type Switcher */}
      <div className="flex p-1 rounded-2xl bg-surface-container/80 border border-outline-variant/25">
        <button
          type="button"
          onClick={() => onChangeOptions((prev) => ({ ...prev, type: 'text' }))}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            options.type === 'text'
              ? 'bg-surface-container-lowest text-on-surface shadow-xs border border-outline-variant/25 font-bold'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Type className="w-3.5 h-3.5" />
          <span>Text</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeOptions((prev) => ({ ...prev, type: 'image' }))}
          className={`flex-1 py-1.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            options.type === 'image'
              ? 'bg-surface-container-lowest text-on-surface shadow-xs border border-outline-variant/25 font-bold'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Image</span>
        </button>
      </div>

      {/* 2. Content: Text or Image */}
      <PdfWatermarkContentOptions options={options} onChangeOptions={onChangeOptions} />

      <div className="h-px bg-outline-variant/15" />

      {/* 3. Appearance Controls */}
      <div className="space-y-4">
        {/* Size Slider */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-on-surface">
              {options.type === 'text' ? 'Font Size' : 'Image Scale'}
            </label>
            <span className="text-[11px] font-mono text-on-surface-variant">
              {options.type === 'text'
                ? `${options.fontSize}pt`
                : `${Math.round(options.imageScale * 100)}%`}
            </span>
          </div>
          {options.type === 'text' ? (
            <input
              type="range"
              min={20}
              max={96}
              step={2}
              value={options.fontSize}
              onChange={(e) =>
                onChangeOptions((prev) => ({ ...prev, fontSize: parseInt(e.target.value, 10) }))
              }
              className="w-full accent-rose-500 cursor-pointer h-1.5 bg-surface-container rounded-lg appearance-none"
            />
          ) : (
            <input
              type="range"
              min={0.1}
              max={0.8}
              step={0.05}
              value={options.imageScale}
              onChange={(e) =>
                onChangeOptions((prev) => ({ ...prev, imageScale: parseFloat(e.target.value) }))
              }
              className="w-full accent-rose-500 cursor-pointer h-1.5 bg-surface-container rounded-lg appearance-none"
            />
          )}
        </div>

        {/* Opacity Slider */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-on-surface">Transparency</label>
            <span className="text-[11px] font-mono text-on-surface-variant">
              {Math.round(options.opacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.06}
            max={0.85}
            step={0.02}
            value={options.opacity}
            onChange={(e) =>
              onChangeOptions((prev) => ({ ...prev, opacity: parseFloat(e.target.value) }))
            }
            className="w-full accent-rose-500 cursor-pointer h-1.5 bg-surface-container rounded-lg appearance-none"
          />
        </div>

        {/* Color Tint (Text only) */}
        {options.type === 'text' && (
          <div>
            <label className="text-xs font-semibold text-on-surface block mb-2">Color Tint</label>
            <div className="flex items-center gap-2 flex-wrap">
              {WATERMARK_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => onChangeOptions((prev) => ({ ...prev, colorHex: c.hex }))}
                  className={`w-6 h-6 rounded-full border transition-all cursor-pointer ${
                    options.colorHex === c.hex
                      ? 'scale-110 ring-2 ring-rose-300 dark:ring-rose-500/60'
                      : 'hover:scale-105 border-outline-variant/35'
                  }`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="h-px bg-outline-variant/15" />

      {/* 4. Rotation with Soft Snaps */}
      <PdfWatermarkRotationSection
        rotation={options.rotation}
        onChangeRotation={(angle) => onChangeOptions((prev) => ({ ...prev, rotation: angle }))}
      />

      <div className="h-px bg-outline-variant/15" />

      {/* 5. Position & Center Reset */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-on-surface flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-on-surface-variant" />
            <span>Position</span>
          </label>
          <span className="text-[10px] font-mono text-on-surface-variant">
            {options.xPercent}% • {options.yPercent}%
          </span>
        </div>
        <button
          type="button"
          onClick={() => onChangeOptions((prev) => ({ ...prev, xPercent: 50, yPercent: 50 }))}
          className="w-full py-1.5 px-3 rounded-xl border border-outline-variant/25 bg-surface-container-low hover:bg-surface-container text-xs font-medium text-on-surface-variant hover:text-on-surface flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Crosshair className="w-3 h-3" />
          <span>Reset to Center</span>
        </button>
      </div>

      <div className="h-px bg-outline-variant/15" />

      {/* 6. Page Range Scope */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-on-surface block">Apply to Pages</label>
        <select
          value={options.pagesScope}
          onChange={(e) =>
            onChangeOptions((prev) => ({
              ...prev,
              pagesScope: e.target.value as any,
            }))
          }
          className="w-full px-2.5 py-1.5 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs text-on-surface focus:outline-none focus:border-rose-300/70 font-medium cursor-pointer"
        >
          <option value="all">All Pages ({totalPages})</option>
          <option value="odd">Odd Pages Only</option>
          <option value="even">Even Pages Only</option>
          <option value="range">Custom Range...</option>
        </select>

        {options.pagesScope === 'range' && (
          <input
            type="text"
            value={options.customPages}
            onChange={(e) =>
              onChangeOptions((prev) => ({ ...prev, customPages: e.target.value }))
            }
            placeholder="e.g. 1-3, 5"
            className="w-full px-2.5 py-1.5 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs font-mono text-on-surface focus:outline-none focus:border-rose-300/70"
          />
        )}
      </div>
    </aside>
  );
};
