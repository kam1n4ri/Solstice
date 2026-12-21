import React from 'react';
import { Trash2, X } from 'lucide-react';
import { RecipeNode } from '@shared/types/recipes';
import { getGroupIconWellClass, getNodeSpec } from './recipeNodeCatalog';
import { RECIPE_NODE_ICONS } from './recipeNodeIcons';
import { RecipeLogoInspector } from './RecipeLogoInspector';
import { RecipeOutputInspector } from './RecipeOutputInspector';
import { cn } from '@/lib/utils';

interface RecipeInspectorPanelProps {
  node: RecipeNode;
  nextCounter: number;
  onChangeConfig: (patch: Record<string, unknown>) => void;
  onChangeNextCounter: (next: number) => void;
  onDeleteNode: () => void;
  onClose: () => void;
}

const DENOISE_OPTIONS = [
  { label: 'Off', value: -1 },
  { label: 'Low', value: 0 },
  { label: 'Med', value: 1 },
  { label: 'High', value: 2 },
  { label: 'Max', value: 3 },
];

export const RecipeInspectorPanel: React.FC<RecipeInspectorPanelProps> = ({
  node,
  nextCounter,
  onChangeConfig,
  onChangeNextCounter,
  onDeleteNode,
  onClose,
}) => {
  const spec = getNodeSpec(node.kind);
  const Icon = RECIPE_NODE_ICONS[node.kind];
  const cfg = node.config || {};
  const canDelete = node.kind !== 'input_files';

  const segBtn = (active: boolean) =>
    cn(
      'flex-1 h-8 rounded-lg text-[11.5px] font-medium transition-colors cursor-pointer',
      active
        ? 'bg-white dark:bg-[#34343c] text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none'
        : 'text-slate-500 dark:text-[#9696a2] hover:text-[#141416] dark:hover:text-[#f2f2f6]'
    );

  const upscaleEngine = String(cfg.engine || 'realesrgan');
  const isWaifu = upscaleEngine.startsWith('waifu2x');
  const upscaleScale = Number(cfg.scale || 2);
  const upscaleDenoise = typeof cfg.denoise === 'number' ? cfg.denoise : 1;

  return (
    <aside className="w-[296px] shrink-0 h-full bg-white dark:bg-[#232327] border-l border-slate-900/[0.06] dark:border-white/[0.05] flex flex-col z-20">
      <div className="px-4 py-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.05] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={cn(
              'h-7.5 w-7.5 rounded-xl flex items-center justify-center shrink-0',
              getGroupIconWellClass(spec.group)
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[13.5px] font-semibold text-[#141416] dark:text-[#f2f2f6] truncate">
              {spec.label}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-[#9696a2] truncate">
              {spec.shortDesc}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="p-1 rounded-lg text-slate-400 dark:text-[#868692] hover:text-[#141416] dark:hover:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {node.kind === 'input_files' && (
          <div className="space-y-2.5 text-slate-500 dark:text-[#9696a2] leading-relaxed">
            <p>
              Pick or drop individual files — or drop an <span className="text-[#141416] dark:text-[#e4e4ec] font-medium">entire folder</span> — to run this recipe automatically.
            </p>
            <p className="text-[11px] text-slate-400 dark:text-[#7c7c88]">
              Folders are scanned in natural order (1, 2, 10) and your original files are never modified.
            </p>
          </div>
        )}

        {node.kind === 'photo_ai_upscale' && (
          <>
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
                AI Engine
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                {[
                  { id: 'realesrgan', label: 'Real-ESRGAN' },
                  { id: 'waifu2x', label: 'Waifu2x' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      const nextScale =
                        opt.id === 'realesrgan' && upscaleScale === 1 ? 2 : upscaleScale;
                      onChangeConfig({ engine: opt.id, scale: nextScale });
                    }}
                    className={segBtn(
                      opt.id === 'waifu2x' ? isWaifu : !isWaifu
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[10.5px] text-slate-400 dark:text-[#7c7c88]">
                {isWaifu
                  ? 'Best for anime, illustrations, line art, and clean denoising.'
                  : 'Best for real photographs, textures, and natural detail.'}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
                Scale Factor
              </label>
              <div
                className={cn(
                  'grid gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]',
                  isWaifu ? 'grid-cols-3' : 'grid-cols-2'
                )}
              >
                {(isWaifu
                  ? [
                      { label: '1× Denoise', value: 1 },
                      { label: '2×', value: 2 },
                      { label: '4×', value: 4 },
                    ]
                  : [
                      { label: '2×', value: 2 },
                      { label: '4×', value: 4 },
                    ]
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeConfig({ scale: opt.value })}
                    className={segBtn(upscaleScale === opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {isWaifu && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
                  Noise Reduction
                </label>
                <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                  {DENOISE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChangeConfig({ denoise: opt.value })}
                      className={segBtn(upscaleDenoise === opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] px-3 py-2.5 text-[11px] text-slate-500 dark:text-[#9292a0] leading-relaxed">
              Runs offline on your GPU and saves crisp lossless PNGs. Up to 16K resolution per image.
            </div>
          </>
        )}

        {node.kind === 'image_stamp_logo' && (
          <RecipeLogoInspector cfg={cfg} onChangeConfig={onChangeConfig} />
        )}

        {node.kind === 'image_convert' && (
          <>
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
                Output Format
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                {(
                  [
                    { id: 'png', label: 'PNG' },
                    { id: 'jpg', label: 'JPG' },
                    { id: 'webp', label: 'WebP' },
                    { id: 'tiff', label: 'TIFF' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeConfig({ format: opt.id })}
                    className={segBtn(String(cfg.format || 'png') === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[10.5px] text-slate-400 dark:text-[#7c7c88]">
                {String(cfg.format || 'png') === 'jpg'
                  ? 'Compact file size for web & sharing (solid white behind transparency).'
                  : String(cfg.format || 'png') === 'tiff'
                    ? 'Lossless uncompressed archive format widely used by print shops.'
                    : String(cfg.format || 'png') === 'webp'
                      ? 'Lossless modern format with smaller files for online stores.'
                      : 'Fast lossless PNG preserving transparency and sharp detail.'}
              </p>
            </div>

            {String(cfg.format || 'png') === 'jpg' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-500 dark:text-[#9696a2]">JPEG Quality</span>
                  <span className="tabular-nums font-medium text-[#141416] dark:text-[#f2f2f6]">
                    {Number(cfg.quality || 92)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={100}
                  value={Number(cfg.quality || 92)}
                  onChange={(e) => onChangeConfig({ quality: Number(e.target.value) })}
                  className="w-full accent-[#141416] dark:accent-[#8f74c9] cursor-pointer"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
                Image Size
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                {[
                  { id: 'original', label: 'Keep Full Size' },
                  { id: 'max', label: 'Fit Max Edge' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeConfig({ resizeMode: opt.id })}
                    className={segBtn(String(cfg.resizeMode || 'original') === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {String(cfg.resizeMode || 'original') === 'max' && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                  {[1080, 2048, 4096].map((px) => (
                    <button
                      key={px}
                      type="button"
                      onClick={() => onChangeConfig({ maxDim: px })}
                      className={segBtn(Number(cfg.maxDim || 2048) === px)}
                    >
                      {px}px
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={128}
                    max={16384}
                    value={Number(cfg.maxDim || 2048)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) onChangeConfig({ maxDim: val });
                    }}
                    className="flex-1 h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c1f] text-[#141416] dark:text-[#f2f2f6] tabular-nums outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/15"
                  />
                  <span className="text-[11px] text-slate-400 dark:text-[#7c7c88]">px max</span>
                </div>
                <p className="text-[10.5px] text-slate-400 dark:text-[#7c7c88]">
                  Shrinks larger images proportionally without stretching smaller ones.
                </p>
              </div>
            )}
          </>
        )}

        {node.kind === 'pdf_to_images' && (
          <>
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
                Render Quality
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                {[
                  { label: 'Standard', dpi: 150 },
                  { label: 'High', dpi: 220 },
                  { label: 'Ultra', dpi: 300 },
                ].map((opt) => (
                  <button
                    key={opt.dpi}
                    type="button"
                    onClick={() => onChangeConfig({ dpi: opt.dpi })}
                    className={segBtn(Number(cfg.dpi || 220) === opt.dpi)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[10.5px] text-slate-400 dark:text-[#7c7c88]">
                {Number(cfg.dpi || 220)} DPI · Higher gives sharper text and diagrams.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
                Image Format
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
                {[
                  { label: 'JPG (Fast)', id: 'jpg' },
                  { label: 'PNG (Lossless)', id: 'png' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeConfig({ format: opt.id })}
                    className={segBtn(String(cfg.format || 'jpg') === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {node.kind === 'images_to_pdf' && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
              Page Size
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              {[
                { label: 'Exact Fit', id: 'original' },
                { label: 'A4', id: 'a4-contain' },
                { label: 'Letter', id: 'letter-contain' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeConfig({ fitMode: opt.id })}
                  className={segBtn(String(cfg.fitMode || 'original') === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-[10.5px] text-slate-400 dark:text-[#7c7c88]">
              Exact Fit keeps the original page proportions with zero white borders.
            </p>
          </div>
        )}

        {node.kind === 'pdf_extract_pages' && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
              Pages to Keep
            </label>
            <input
              type="text"
              value={String(cfg.pages ?? '1-5')}
              onChange={(e) => onChangeConfig({ pages: e.target.value })}
              placeholder="e.g. 1-5, 8, 10-12 or odd"
              className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c1f] text-[#141416] dark:text-[#f2f2f6] placeholder:text-slate-400 dark:placeholder:text-[#767682] outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/15"
            />
          </div>
        )}

        {node.kind === 'pdf_compress' && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
              Compression Level
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
              {(['light', 'balanced', 'maximum'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeConfig({ preset })}
                  className={segBtn(String(cfg.preset || 'balanced') === preset)}
                >
                  {preset.charAt(0).toUpperCase() + preset.slice(1)}
                </button>
              ))}
            </div>
          </div>
        )}

        {node.kind === 'pdf_ocr' && (
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-[#141416] dark:text-[#e4e4ec]">
              Skip pages that already have text
            </span>
            <input
              type="checkbox"
              checked={cfg.skipTextPages !== false}
              onChange={(e) => onChangeConfig({ skipTextPages: e.target.checked })}
              className="h-4 w-4 accent-[#141416] dark:accent-[#8f74c9] rounded"
            />
          </label>
        )}

        {(node.kind === 'pdf_protect' || node.kind === 'pdf_unlock') && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
                Password
              </label>
              <input
                type="password"
                value={String(cfg.password ?? '')}
                onChange={(e) => onChangeConfig({ password: e.target.value })}
                placeholder={
                  node.kind === 'pdf_protect' ? 'Set PDF password' : 'Optional unlock password'
                }
                className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c1f] text-[#141416] dark:text-[#f2f2f6] placeholder:text-slate-400 dark:placeholder:text-[#767682] outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/15"
              />
            </div>
            {node.kind === 'pdf_protect' && (
              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-600 dark:text-[#c4c4d0]">Allow printing</span>
                  <input
                    type="checkbox"
                    checked={cfg.allowPrint !== false}
                    onChange={(e) => onChangeConfig({ allowPrint: e.target.checked })}
                    className="h-4 w-4 accent-[#141416] dark:accent-[#8f74c9]"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-600 dark:text-[#c4c4d0]">Allow copying text</span>
                  <input
                    type="checkbox"
                    checked={Boolean(cfg.allowCopy)}
                    onChange={(e) => onChangeConfig({ allowCopy: e.target.checked })}
                    className="h-4 w-4 accent-[#141416] dark:accent-[#8f74c9]"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {node.kind === 'output_save' && (
          <RecipeOutputInspector
            cfg={cfg}
            nextCounter={nextCounter}
            onChangeConfig={onChangeConfig}
            onChangeNextCounter={onChangeNextCounter}
          />
        )}
      </div>

      {canDelete && (
        <div className="p-3 border-t border-slate-900/[0.06] dark:border-white/[0.05]">
          <button
            type="button"
            onClick={onDeleteNode}
            className="w-full h-8 rounded-xl bg-[#f6f8fb] hover:bg-rose-50 dark:bg-[#2f2f36] dark:hover:bg-rose-500/15 text-slate-600 dark:text-[#c8c8d2] hover:text-rose-600 dark:hover:text-rose-400 text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove Step</span>
          </button>
        </div>
      )}
    </aside>
  );
};
