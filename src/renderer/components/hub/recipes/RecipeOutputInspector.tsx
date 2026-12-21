import React from 'react';
import { FolderOpen } from 'lucide-react';
import { previewBatchNames } from './recipeNodeCatalog';
import { cn } from '@/lib/utils';

interface RecipeOutputInspectorProps {
  cfg: Record<string, unknown>;
  nextCounter: number;
  onChangeConfig: (patch: Record<string, unknown>) => void;
  onChangeNextCounter: (next: number) => void;
}

const NAME_TOKENS = ['{name}', '{counter}', '{counter:02}', '{counter:03}', '{date}'];

export const RecipeOutputInspector: React.FC<RecipeOutputInspectorProps> = ({
  cfg,
  nextCounter,
  onChangeConfig,
  onChangeNextCounter,
}) => {
  const pattern = String(cfg.namePattern ?? '{name}');
  const destination = String(cfg.destination || 'solstice');
  const imageFolderMode = String(cfg.imageFolderMode || 'subfolder');
  const [sample1, sample2] = previewBatchNames(pattern, nextCounter);

  const segBtn = (active: boolean) =>
    cn(
      'flex-1 h-8 rounded-lg text-[11.5px] font-medium transition-colors cursor-pointer',
      active
        ? 'bg-white dark:bg-[#34343c] text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none'
        : 'text-slate-500 dark:text-[#9696a2] hover:text-[#141416] dark:hover:text-[#f2f2f6]'
    );

  const pickFolder = async () => {
    const folder = await window.solsticeAPI?.recipesPickExportFolder?.();
    if (folder) onChangeConfig({ exportDir: folder });
  };

  return (
    <>
      <div className="space-y-1.5">
        <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
          File Name Pattern
        </label>
        <input
          type="text"
          value={pattern}
          onChange={(e) => onChangeConfig({ namePattern: e.target.value })}
          placeholder="e.g. {name}_2x or Shot {counter:02}"
          className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c1f] text-[#141416] dark:text-[#f2f2f6] placeholder:text-slate-400 dark:placeholder:text-[#767682] outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/15"
        />
        <div className="flex flex-wrap gap-1 pt-0.5">
          {NAME_TOKENS.map((tok) => (
            <button
              key={tok}
              type="button"
              onClick={() => {
                const cur = pattern;
                const sep = cur && !cur.endsWith(' ') && !cur.endsWith('_') && !cur.endsWith('-') ? '_' : '';
                onChangeConfig({ namePattern: `${cur}${sep}${tok}` });
              }}
              className="px-2 py-0.5 rounded-md bg-[#f6f8fb] hover:bg-slate-900/[0.07] dark:bg-[#2f2f36] dark:hover:bg-[#3a3a43] text-[10.5px] font-medium text-slate-600 dark:text-[#c8c8d2] hover:text-[#141416] dark:hover:text-[#f2f2f6] cursor-pointer"
            >
              + {tok}
            </button>
          ))}
        </div>

        {/* Live 2-item batch naming preview */}
        <div className="rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] px-3 py-2 space-y-1 mt-1.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-[#767684]">
            Batch preview
          </p>
          <p className="text-[11px] text-[#141416] dark:text-[#e8e8f0] truncate">{sample1}</p>
          <p className="text-[11px] text-slate-500 dark:text-[#9696a4] truncate">{sample2}</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
          Image Batch Layout
        </label>
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
          {[
            { id: 'subfolder', label: 'New Subfolder' },
            { id: 'direct', label: 'Direct in Folder' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeConfig({ imageFolderMode: opt.id })}
              className={segBtn(imageFolderMode === opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <p className="text-[10.5px] text-slate-400 dark:text-[#7c7c88]">
          {imageFolderMode === 'direct'
            ? 'Saves each renamed image directly into your destination folder.'
            : 'Groups each batch neatly inside a new subfolder.'}
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
          Next Counter Number
        </label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            value={nextCounter}
            onChange={(e) =>
              onChangeNextCounter(Math.max(1, parseInt(e.target.value || '1', 10) || 1))
            }
            className="w-24 h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c1f] text-[#141416] dark:text-[#f2f2f6] outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/15"
          />
          <button
            type="button"
            onClick={() => onChangeNextCounter(1)}
            className="h-9 px-3 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#2f2f36] dark:hover:bg-[#3a3a43] text-[11px] font-medium text-slate-600 dark:text-[#c8c8d2] hover:text-[#141416] dark:hover:text-[#f2f2f6] cursor-pointer"
          >
            Reset to 1
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
          Save To
        </label>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
          {[
            { id: 'solstice', label: 'Solstice' },
            { id: 'folder', label: 'Folder' },
            { id: 'both', label: 'Both' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeConfig({ destination: opt.id })}
              className={segBtn(destination === opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {destination !== 'solstice' && (
          <div className="pt-1.5 space-y-1.5">
            <button
              type="button"
              onClick={pickFolder}
              className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#2f2f36] dark:hover:bg-[#3a3a43] text-[#141416] dark:text-[#f2f2f6] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5 text-slate-500 dark:text-[#9898a6]" />
              <span>{cfg.exportDir ? 'Change Folder' : 'Choose Folder'}</span>
            </button>
            {Boolean(cfg.exportDir) && (
              <p className="text-[10.5px] text-slate-500 dark:text-[#8e8e9a] break-all leading-relaxed">
                {String(cfg.exportDir)}
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
};
