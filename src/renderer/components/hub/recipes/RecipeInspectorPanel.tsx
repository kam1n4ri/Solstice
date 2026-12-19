import React from 'react';
import { FolderOpen, Trash2, X } from 'lucide-react';
import { RecipeNode } from '@shared/types/recipes';
import { getNodeSpec, previewNamePattern } from './recipeNodeCatalog';
import { cn } from '@/lib/utils';

interface RecipeInspectorPanelProps {
  node: RecipeNode;
  nextCounter: number;
  onChangeConfig: (patch: Record<string, unknown>) => void;
  onChangeNextCounter: (next: number) => void;
  onDeleteNode: () => void;
  onClose: () => void;
}

const NAME_TOKENS = ['{counter}', '{counter:02}', '{name}', '{date}'];

export const RecipeInspectorPanel: React.FC<RecipeInspectorPanelProps> = ({
  node,
  nextCounter,
  onChangeConfig,
  onChangeNextCounter,
  onDeleteNode,
  onClose,
}) => {
  const spec = getNodeSpec(node.kind);
  const cfg = node.config || {};
  const canDelete = node.kind !== 'input_files';

  const pickFolder = async () => {
    const folder = await window.solsticeAPI?.recipesPickExportFolder?.();
    if (folder) onChangeConfig({ exportDir: folder });
  };

  const segBtn = (active: boolean) =>
    cn(
      'flex-1 h-8 rounded-lg text-[11.5px] font-medium transition-colors cursor-pointer',
      active
        ? 'bg-white text-[#141416] shadow-[0_1px_3px_rgba(15,23,42,0.08)]'
        : 'text-slate-500 hover:text-[#141416]'
    );

  return (
    <aside className="w-[292px] shrink-0 h-full bg-white border-l border-slate-900/[0.06] flex flex-col">
      <div className="px-4 py-3.5 border-b border-slate-900/[0.06] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[13.5px] font-semibold text-[#141416] truncate">{spec.label}</h2>
          <p className="text-[11px] text-slate-500 truncate">{spec.shortDesc}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="p-1 rounded-lg text-slate-400 hover:text-[#141416] hover:bg-slate-900/[0.05] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {node.kind === 'input_files' && (
          <p className="text-slate-500 leading-relaxed">
            When you run this recipe, pick or drop one or more PDFs (or images). If you drop multiple PDFs without a Merge step, each one runs through the recipe in order.
          </p>
        )}

        {node.kind === 'pdf_to_images' && (
          <>
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500">Render Quality</label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb]">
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
              <p className="text-[10.5px] text-slate-400">
                {Number(cfg.dpi || 220)} DPI · Higher gives sharper text and diagrams.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500">Image Format</label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb]">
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
            <label className="text-[11px] font-medium text-slate-500">Page Size</label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb]">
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
            <p className="text-[10.5px] text-slate-400">
              Exact Fit keeps the original page proportions with zero white borders.
            </p>
          </div>
        )}

        {node.kind === 'pdf_extract_pages' && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500">Pages to Keep</label>
            <input
              type="text"
              value={String(cfg.pages ?? '1-5')}
              onChange={(e) => onChangeConfig({ pages: e.target.value })}
              placeholder="e.g. 1-5, 8, 10-12 or odd"
              className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] text-[#141416] placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
        )}

        {node.kind === 'pdf_compress' && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-500">Compression Level</label>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb]">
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
            <span className="text-[#141416]">Skip pages that already have text</span>
            <input
              type="checkbox"
              checked={cfg.skipTextPages !== false}
              onChange={(e) => onChangeConfig({ skipTextPages: e.target.checked })}
              className="h-4 w-4 accent-[#141416] rounded"
            />
          </label>
        )}

        {(node.kind === 'pdf_protect' || node.kind === 'pdf_unlock') && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500">Password</label>
              <input
                type="password"
                value={String(cfg.password ?? '')}
                onChange={(e) => onChangeConfig({ password: e.target.value })}
                placeholder={node.kind === 'pdf_protect' ? 'Set PDF password' : 'Optional unlock password'}
                className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] text-[#141416] placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            {node.kind === 'pdf_protect' && (
              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-600">Allow printing</span>
                  <input
                    type="checkbox"
                    checked={cfg.allowPrint !== false}
                    onChange={(e) => onChangeConfig({ allowPrint: e.target.checked })}
                    className="h-4 w-4 accent-[#141416]"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-slate-600">Allow copying text</span>
                  <input
                    type="checkbox"
                    checked={Boolean(cfg.allowCopy)}
                    onChange={(e) => onChangeConfig({ allowCopy: e.target.checked })}
                    className="h-4 w-4 accent-[#141416]"
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {node.kind === 'output_save' && (
          <>
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500">File Name Pattern</label>
              <input
                type="text"
                value={String(cfg.namePattern ?? '{name}')}
                onChange={(e) => onChangeConfig({ namePattern: e.target.value })}
                placeholder="e.g. DPP {counter}"
                className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] text-[#141416] placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-slate-900/10"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                {NAME_TOKENS.map((tok) => (
                  <button
                    key={tok}
                    type="button"
                    onClick={() => {
                      const cur = String(cfg.namePattern ?? '');
                      const sep = cur && !cur.endsWith(' ') ? ' ' : '';
                      onChangeConfig({ namePattern: `${cur}${sep}${tok}` });
                    }}
                    className="px-2 py-0.5 rounded-md bg-[#f6f8fb] hover:bg-slate-900/[0.07] text-[10.5px] font-medium text-slate-600 hover:text-[#141416] cursor-pointer"
                  >
                    + {tok}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                Next file:{' '}
                <span className="font-medium text-[#141416]">
                  {previewNamePattern(String(cfg.namePattern ?? '{name}'), nextCounter)}
                </span>
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500">Next Counter Number</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={nextCounter}
                  onChange={(e) =>
                    onChangeNextCounter(Math.max(1, parseInt(e.target.value || '1', 10) || 1))
                  }
                  className="w-24 h-9 px-3 rounded-xl bg-[#f6f8fb] text-[#141416] outline-none focus:ring-2 focus:ring-slate-900/10"
                />
                <button
                  type="button"
                  onClick={() => onChangeNextCounter(1)}
                  className="h-9 px-3 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-[11px] font-medium text-slate-600 hover:text-[#141416] cursor-pointer"
                >
                  Reset to 1
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-500">Save To</label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb]">
                {[
                  { id: 'solstice', label: 'Solstice' },
                  { id: 'folder', label: 'Folder' },
                  { id: 'both', label: 'Both' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeConfig({ destination: opt.id })}
                    className={segBtn(String(cfg.destination || 'solstice') === opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {String(cfg.destination || 'solstice') !== 'solstice' && (
                <div className="pt-1.5 space-y-1.5">
                  <button
                    type="button"
                    onClick={pickFolder}
                    className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-[#141416] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-slate-500" />
                    <span>{cfg.exportDir ? 'Change Folder' : 'Choose Folder'}</span>
                  </button>
                  {Boolean(cfg.exportDir) && (
                    <p className="text-[10.5px] text-slate-500 break-all leading-relaxed">
                      {String(cfg.exportDir)}
                    </p>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {canDelete && (
        <div className="p-3 border-t border-slate-900/[0.06]">
          <button
            type="button"
            onClick={onDeleteNode}
            className="w-full h-8 rounded-xl bg-[#f6f8fb] hover:bg-rose-50 text-slate-600 hover:text-rose-600 text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove Step</span>
          </button>
        </div>
      )}
    </aside>
  );
};
