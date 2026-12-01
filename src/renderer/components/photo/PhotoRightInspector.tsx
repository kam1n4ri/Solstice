import React, { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { PhotoAdjustments, PhotoLayer, PhotoProject } from './engine/photoTypes';
import { PhotoDesignTab } from './PhotoDesignTab';
import { PhotoAdjustPanel } from './PhotoAdjustPanel';

interface PhotoRightInspectorProps {
  project: PhotoProject;
  selectedLayerId: string | null;
  installedFonts: string[];
  previewDataUrl?: string;
  onFitScreen: () => void;
  onUpdateLayer: (id: string, updater: (l: PhotoLayer) => PhotoLayer, record?: boolean) => void;
  onQuickAction: (action: 'center-h' | 'center-v' | 'flip-x' | 'flip-y' | 'fit') => void;
  onUpdateAdjustments: (adj: PhotoAdjustments, recordHistory?: boolean) => void;
  onUpdateCanvas: (width: number, height: number, background: string, cornerRadius?: number) => void;
}

export const PhotoRightInspector: React.FC<PhotoRightInspectorProps> = (props) => {
  const [tab, setTab] = useState<'tone' | 'design'>('tone');
  const selectedLayer = props.project.layers.find((l) => l.id === props.selectedLayerId) || null;

  return (
    <aside className="w-[276px] shrink-0 bg-surface-container-lowest border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_1px_4px_rgba(15,23,42,0.03)] dark:shadow-[0_14px_44px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.04)] rounded-2xl flex flex-col overflow-hidden select-none">
      {/* Top Preview Card (Image #2 top-right Navigator reaching top) */}
      <div className="p-2.5 border-b border-outline-variant/15 dark:border-white/[0.06] shrink-0">
        <div className="relative aspect-[16/10] w-full rounded-xl bg-surface-container-low dark:bg-[#0b0c10] border border-outline-variant/20 dark:border-white/[0.08] overflow-hidden flex items-center justify-center">
          {props.previewDataUrl ? (
            <img
              src={props.previewDataUrl}
              alt="Artwork preview"
              className="w-full h-full object-contain"
            />
          ) : (
            <span className="text-[11px] text-outline">Preview</span>
          )}
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-sm border border-white/10 text-[10px] font-mono text-zinc-100">
            {props.project.width} × {props.project.height}
          </span>
          <button
            type="button"
            onClick={props.onFitScreen}
            title="Fit canvas to viewport"
            className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-sm border border-white/15 text-[10px] font-medium text-zinc-100 inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Maximize2 className="w-2.5 h-2.5 text-fuchsia-200" />
            <span>Fit</span>
          </button>
        </div>

        {/* Adjust | Layout Switch */}
        <div className="grid grid-cols-2 gap-1 p-0.5 mt-2.5 rounded-xl bg-surface-container-low/85 dark:bg-surface-container/60 border border-outline-variant/20 dark:border-white/[0.05]">
          {(
            [
              { id: 'tone', label: 'Adjust' },
              { id: 'design', label: 'Layout' },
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

      {tab === 'tone' ? (
        <PhotoAdjustPanel
          project={props.project}
          selectedLayer={selectedLayer}
          onUpdateAdjustments={props.onUpdateAdjustments}
          onUpdateCanvas={props.onUpdateCanvas}
        />
      ) : (
        <PhotoDesignTab
          selectedLayer={selectedLayer}
          installedFonts={props.installedFonts}
          onUpdateLayer={props.onUpdateLayer}
          onQuickAction={props.onQuickAction}
        />
      )}
    </aside>
  );
};
