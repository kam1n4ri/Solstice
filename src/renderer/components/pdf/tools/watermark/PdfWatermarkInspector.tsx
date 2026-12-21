import React from 'react';
import { Crosshair, Image as ImageIcon, Loader2, Type } from 'lucide-react';
import { WatermarkOptions, WATERMARK_COLORS } from './PdfWatermarkTypes';
import { PdfWatermarkContentOptions } from './PdfWatermarkContentOptions';
import { PdfWatermarkRotationSection } from './PdfWatermarkRotationSection';
import { cn } from '@/lib/utils';

interface PdfWatermarkInspectorProps {
  options: WatermarkOptions;
  onChangeOptions: (updater: (prev: WatermarkOptions) => WatermarkOptions) => void;
  totalPages: number;
  outputName: string;
  setOutputName: (name: string) => void;
  error: string | null;
  isProcessing: boolean;
  canApply: boolean;
  onApplyWatermark: () => void;
}

/** Monochrome right inspector panel with pinned bottom filename and dusty-blush Apply CTA. */
export const PdfWatermarkInspector: React.FC<PdfWatermarkInspectorProps> = ({
  options,
  onChangeOptions,
  totalPages,
  outputName,
  setOutputName,
  error,
  isProcessing,
  canApply,
  onApplyWatermark,
}) => {
  return (
    <aside className="w-80 border-l border-slate-900/[0.06] dark:border-white/[0.06] bg-surface-container-lowest dark:bg-[#242428] flex flex-col h-full select-none font-sans">
      {/* Scrollable Controls */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
        {/* Text / Image Segmented Toggle */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
          {[
            { id: 'text' as const, label: 'Text', icon: Type },
            { id: 'image' as const, label: 'Image', icon: ImageIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = options.type === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeOptions((prev) => ({ ...prev, type: tab.id }))}
                className={cn(
                  'py-1.5 text-xs rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer',
                  active
                    ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-on-surface font-medium'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Text or Image Input */}
        <PdfWatermarkContentOptions options={options} onChangeOptions={onChangeOptions} />

        <div className="h-px bg-slate-900/[0.05] dark:bg-white/[0.06]" />

        {/* Size & Opacity Sliders */}
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-on-surface">
                {options.type === 'text' ? 'Size' : 'Image Scale'}
              </label>
              <span className="text-[11px] font-mono text-slate-500">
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
                className="w-full accent-[#141416] dark:accent-[#e5c2ce] cursor-pointer h-1.5 bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-lg"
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
                className="w-full accent-[#141416] dark:accent-[#e5c2ce] cursor-pointer h-1.5 bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-lg"
              />
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-on-surface">Opacity</label>
              <span className="text-[11px] font-mono text-slate-500">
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
              className="w-full accent-[#141416] dark:accent-[#e5c2ce] cursor-pointer h-1.5 bg-[#f6f8fb] dark:bg-[#1c1c20] rounded-lg"
            />
          </div>

          {options.type === 'text' && (
            <div>
              <label className="text-xs font-semibold text-on-surface block mb-2">Color</label>
              <div className="flex items-center gap-2 flex-wrap">
                {WATERMARK_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => onChangeOptions((prev) => ({ ...prev, colorHex: c.hex }))}
                    className={cn(
                      'w-6 h-6 rounded-full transition-all cursor-pointer',
                      options.colorHex === c.hex
                        ? 'scale-110 ring-2 ring-offset-2 ring-[#141416] dark:ring-[#f4f4f6] dark:ring-offset-[#242428]'
                        : 'hover:scale-105 ring-1 ring-slate-900/10 dark:ring-white/10'
                    )}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="h-px bg-slate-900/[0.05] dark:bg-white/[0.06]" />

        {/* Rotation */}
        <PdfWatermarkRotationSection
          rotation={options.rotation}
          onChangeRotation={(angle) => onChangeOptions((prev) => ({ ...prev, rotation: angle }))}
        />

        <div className="h-px bg-slate-900/[0.05] dark:bg-white/[0.06]" />

        {/* Position */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-on-surface">Position</label>
            <span className="text-[11px] font-mono text-slate-400">
              {Math.round(options.xPercent)}% · {Math.round(options.yPercent)}%
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChangeOptions((prev) => ({ ...prev, xPercent: 50, yPercent: 50 }))}
            className="w-full h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-200/70 dark:hover:bg-[#383842] text-xs font-medium text-on-surface flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Center on page</span>
          </button>
        </div>

        <div className="h-px bg-slate-900/[0.05] dark:bg-white/[0.06]" />

        {/* Page Scope Segmented Toggle */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-on-surface block">Pages</label>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
            {[
              { id: 'all' as const, label: 'All' },
              { id: 'odd' as const, label: 'Odd' },
              { id: 'even' as const, label: 'Even' },
              { id: 'range' as const, label: 'Range' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeOptions((prev) => ({ ...prev, pagesScope: item.id }))}
                className={cn(
                  'py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer text-center',
                  options.pagesScope === item.id
                    ? 'bg-white dark:bg-[#35353d] text-on-surface font-semibold shadow-2xs dark:shadow-none'
                    : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {options.pagesScope === 'range' && (
            <input
              type="text"
              value={options.customPages}
              onChange={(e) =>
                onChangeOptions((prev) => ({ ...prev, customPages: e.target.value }))
              }
              placeholder="e.g. 1-3, 5"
              className="w-full h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-mono text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
            />
          )}
        </div>
      </div>

      {/* Pinned Save & Apply Dock */}
      <div className="p-4 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-surface-container-lowest dark:bg-[#242428] space-y-2.5 shrink-0">
        <div>
          <label className="text-[11px] font-medium text-slate-400 block mb-1">
            Output file name
          </label>
          <input
            type="text"
            value={outputName}
            onChange={(e) => setOutputName(e.target.value)}
            placeholder="Watermarked_Document.pdf"
            className="w-full h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-medium text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
          />
        </div>

        {error && (
          <div className="px-3 py-2 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={totalPages === 0 || isProcessing || !canApply}
          onClick={onApplyWatermark}
          className="w-full h-10 px-4 rounded-xl bg-[#fae0e7] hover:bg-[#f5ced9] dark:bg-[#442b35] dark:hover:bg-[#523440] text-[#141416] dark:text-[#f8dce5] font-medium text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 active:scale-[0.99]"
        >
          {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{isProcessing ? 'Applying Watermark...' : 'Apply Watermark'}</span>
        </button>
      </div>
    </aside>
  );
};
