import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Folder,
  ImagePlus,
  Lock,
  Paintbrush,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { PhotoLayer, PhotoShapeLayer } from './engine/photoTypes';
import { PhotoLeftAssetsTab } from './PhotoLeftAssetsTab';

interface PhotoLeftStudioPanelProps {
  title: string;
  onTitleChange: (t: string) => void;
  statusText: string;
  filePath: string | null;
  onBackToHome: () => void;
  layers: PhotoLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onUpdateLayer: (id: string, updater: (l: PhotoLayer) => PhotoLayer, record?: boolean) => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onAddImage: () => void;
  onAddPaint: () => void;
  onAddText: (presetText?: string, fontSize?: number) => void;
  onAddShape: (kind: PhotoShapeLayer['shapeKind']) => void;
}

export const PhotoLeftStudioPanel: React.FC<PhotoLeftStudioPanelProps> = ({
  title,
  onTitleChange,
  statusText,
  filePath,
  onBackToHome,
  layers,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
  onMoveLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onAddImage,
  onAddPaint,
  onAddText,
  onAddShape,
}) => {
  const [tab, setTab] = useState<'assets' | 'layers'>('layers');
  const selected = layers.find((l) => l.id === selectedLayerId) || null;
  const topToBottom = [...layers].reverse();
  const isSaved = statusText === 'All changes saved' || statusText === 'Saved' || statusText === 'Saved locally';

  return (
    <aside className="w-[244px] shrink-0 bg-surface-container-lowest border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_14px_44px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.04)] rounded-2xl flex flex-col overflow-hidden select-none">
      <div className="px-2.5 pt-2.5 pb-2 border-b border-outline-variant/15 dark:border-white/[0.06] shrink-0 space-y-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onBackToHome}
            title="Back to Gallery"
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>

          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            placeholder="Untitled photo"
            className="flex-1 min-w-0 h-7 px-1.5 rounded-lg text-xs font-semibold text-on-surface bg-transparent hover:bg-surface-container-low/80 dark:hover:bg-white/[0.05] focus:bg-surface-container-low dark:focus:bg-surface-container border border-transparent focus:border-fuchsia-300/70 dark:focus:border-fuchsia-700/60 focus:outline-none truncate transition-colors"
          />

          <span
            title={statusText}
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              isSaved ? 'bg-emerald-500/75' : 'bg-amber-400 animate-pulse'
            }`}
          />

          {filePath && (
            <button
              type="button"
              onClick={() => window.solsticeAPI?.revealInFolder?.(filePath)}
              title="Show working copy in folder"
              className="p-1.5 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container/70 transition-colors cursor-pointer shrink-0"
            >
              <Folder className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-surface-container-low/85 dark:bg-surface-container/60 border border-outline-variant/20 dark:border-white/[0.05]">
          {(
            [
              { id: 'assets', label: 'Assets' },
              { id: 'layers', label: `Layers · ${layers.length}` },
            ] as const
          ).map((item) => {
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`h-7 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-surface-container-lowest dark:bg-surface-container-high text-on-surface shadow-2xs border border-outline-variant/20 dark:border-white/[0.08]'
                    : 'text-outline hover:text-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'assets' ? (
        <PhotoLeftAssetsTab
          onAddImage={onAddImage}
          onAddPaint={onAddPaint}
          onAddText={onAddText}
          onAddShape={onAddShape}
        />
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
            {topToBottom.map((layer) => {
              const isSelected = layer.id === selectedLayerId;
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`rounded-xl px-2 py-1.5 border transition-all cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? 'bg-fuchsia-50/75 dark:bg-fuchsia-950/35 border-fuchsia-200/75 dark:border-fuchsia-800/50 text-on-surface'
                      : 'bg-transparent hover:bg-surface-container-low/75 dark:hover:bg-white/[0.04] border-transparent text-on-surface-variant'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateLayer(layer.id, (l) => ({ ...l, visible: !l.visible }));
                    }}
                    title={layer.visible ? 'Hide' : 'Show'}
                    className="p-1 rounded-md text-outline hover:text-on-surface cursor-pointer shrink-0"
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-45" />}
                  </button>

                  <div className="w-8 h-8 rounded-lg bg-surface-container-low dark:bg-[#0e0f14] border border-outline-variant/25 dark:border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0">
                    {layer.kind === 'image' ? (
                      <img src={layer.src} alt="" className="w-full h-full object-cover" />
                    ) : layer.kind === 'paint' && layer.rasterDataUrl ? (
                      <img src={layer.rasterDataUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[10px] font-bold text-outline uppercase">{layer.kind[0]}</span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-on-surface truncate">{layer.name}</p>
                    <p className="text-[10px] font-mono text-outline">{Math.round(layer.opacity * 100)}%</p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateLayer(layer.id, (l) => ({ ...l, locked: !l.locked }));
                    }}
                    title={layer.locked ? 'Unlock' : 'Lock'}
                    className="p-1 rounded-md text-outline hover:text-on-surface cursor-pointer"
                  >
                    {layer.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-2.5 border-t border-outline-variant/15 dark:border-white/[0.06] space-y-2">
            {selected && (
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onMoveLayer(selected.id, 'up')}
                    title="Bring forward"
                    className="p-1.5 rounded-lg hover:bg-surface-container text-outline hover:text-on-surface cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveLayer(selected.id, 'down')}
                    title="Send backward"
                    className="p-1.5 rounded-lg hover:bg-surface-container text-outline hover:text-on-surface cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateLayer(selected.id)}
                    title="Duplicate"
                    className="p-1.5 rounded-lg hover:bg-surface-container text-outline hover:text-on-surface cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={layers.length <= 1}
                  onClick={() => onDeleteLayer(selected.id)}
                  title="Delete layer"
                  className="p-1.5 rounded-lg text-outline hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1 text-[11px] font-medium">
              <button
                type="button"
                onClick={onAddPaint}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-surface-container-low dark:bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 dark:border-white/[0.06] text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <Paintbrush className="w-3 h-3" />
                <span>Paint</span>
              </button>
              <button
                type="button"
                onClick={() => onAddText()}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-surface-container-low dark:bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 dark:border-white/[0.06] text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <Type className="w-3 h-3" />
                <span>Text</span>
              </button>
              <button
                type="button"
                onClick={onAddImage}
                className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-surface-container-low dark:bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 dark:border-white/[0.06] text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <ImagePlus className="w-3 h-3" />
                <span>Photo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
