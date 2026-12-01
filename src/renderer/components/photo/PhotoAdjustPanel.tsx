import React, { useState } from 'react';
import {
  ChevronDown,
  Contrast,
  Droplets,
  Frame,
  Sparkles,
  Sun,
} from 'lucide-react';
import { PhotoAdjustments, PhotoLayer, PhotoProject } from './engine/photoTypes';
import { DEFAULT_ADJUSTMENTS, FILTER_PRESETS } from './engine/photoDefaults';
import { PhotoToneCurve } from './PhotoToneCurve';

interface PhotoAdjustPanelProps {
  project: PhotoProject;
  selectedLayer: PhotoLayer | null;
  onUpdateAdjustments: (adj: PhotoAdjustments, recordHistory?: boolean) => void;
  onUpdateCanvas: (width: number, height: number, background: string, cornerRadius?: number) => void;
}

const BG_SWATCHES = ['transparent', '#ffffff', '#faf8f5', '#18181b', '#09090b'];

export const PhotoAdjustPanel: React.FC<PhotoAdjustPanelProps> = ({
  project,
  selectedLayer,
  onUpdateAdjustments,
  onUpdateCanvas,
}) => {
  const [openGroup, setOpenGroup] = useState<'light' | 'color' | 'effects' | null>('light');
  const [canvasW, setCanvasW] = useState(project.width);
  const [canvasH, setCanvasH] = useState(project.height);
  const adj = selectedLayer?.adjustments || DEFAULT_ADJUSTMENTS;

  const renderSlider = (
    key: keyof PhotoAdjustments,
    label: string,
    min: number,
    max: number,
    unit: string
  ) => (
    <div key={key} className="pt-1.5">
      <div className="flex items-center justify-between text-[11px] text-on-surface-variant mb-0.5">
        <span>{label}</span>
        <span className="font-mono text-[10px] text-on-surface">
          {adj[key]}
          {unit}
        </span>
      </div>
      <input
        type="range"
        disabled={!selectedLayer}
        min={min}
        max={max}
        value={adj[key]}
        onChange={(e) => onUpdateAdjustments({ ...adj, [key]: Number(e.target.value) }, false)}
        onMouseUp={() => onUpdateAdjustments({ ...adj }, true)}
        className="w-full accent-fuchsia-600/80 dark:accent-fuchsia-300 disabled:opacity-40"
      />
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar text-xs select-none">
      <PhotoToneCurve
        adjustments={adj}
        disabled={!selectedLayer}
        onChange={onUpdateAdjustments}
      />

      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { label: 'Auto', icon: Sparkles, adj: FILTER_PRESETS[2].adjustments },
            { label: 'B&W', icon: Contrast, adj: FILTER_PRESETS[5].adjustments },
            { label: 'Film', icon: Sun, adj: FILTER_PRESETS[1].adjustments },
          ] as const
        ).map(({ label, icon: Icon, adj: presetAdj }) => (
          <button
            key={label}
            type="button"
            disabled={!selectedLayer}
            onClick={() => onUpdateAdjustments({ ...presetAdj }, true)}
            className="h-8 rounded-xl bg-surface-container-low/75 dark:bg-surface-container/65 hover:bg-fuchsia-50/80 dark:hover:bg-fuchsia-950/40 text-on-surface-variant hover:text-fuchsia-800 dark:hover:text-fuchsia-200 border border-outline-variant/20 dark:border-white/[0.07] hover:border-fuchsia-200/70 dark:hover:border-fuchsia-800/50 flex items-center justify-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-40"
          >
            <Icon className="w-3 h-3" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl bg-surface-container-low/75 dark:bg-surface-container/65 border border-outline-variant/20 dark:border-white/[0.07]">
        <span className="text-[11px] font-medium text-on-surface-variant">Looks</span>
        <div className="flex items-center gap-1.5">
          {FILTER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={!selectedLayer}
              title={preset.name}
              onClick={() => onUpdateAdjustments({ ...preset.adjustments }, true)}
              style={{ backgroundColor: preset.swatch }}
              className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 hover:scale-110 transition-transform cursor-pointer disabled:opacity-40"
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        {(
          [
            {
              id: 'light',
              label: 'Light',
              icon: Sun,
              content: (
                <>
                  {renderSlider('brightness', 'Brightness', 30, 200, '%')}
                  {renderSlider('contrast', 'Contrast', 30, 200, '%')}
                  {renderSlider('vignette', 'Vignette', 0, 100, '%')}
                </>
              ),
            },
            {
              id: 'color',
              label: 'Color',
              icon: Droplets,
              content: (
                <>
                  {renderSlider('saturation', 'Saturation', 0, 200, '%')}
                  {renderSlider('temperature', 'Warmth', -50, 50, '')}
                  {renderSlider('hue', 'Hue Shift', -180, 180, '°')}
                  {renderSlider('sepia', 'Vintage', 0, 100, '%')}
                </>
              ),
            },
            {
              id: 'effects',
              label: 'Effects & Frame',
              icon: Frame,
              content: (
                <div className="pt-1.5 space-y-2.5">
                  {renderSlider('blur', 'Blur', 0, 20, 'px')}
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-on-surface-variant mb-0.5">
                      <span>Rounded Frame</span>
                      <span className="font-mono text-[10px] text-on-surface">{project.cornerRadius || 0}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={160}
                      value={project.cornerRadius || 0}
                      onChange={(e) =>
                        onUpdateCanvas(project.width, project.height, project.background, Number(e.target.value))
                      }
                      className="w-full accent-fuchsia-600/80 dark:accent-fuchsia-300"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <input
                      type="number"
                      min={64}
                      max={8000}
                      value={canvasW}
                      onChange={(e) => setCanvasW(Number(e.target.value))}
                      className="w-16 h-7 px-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/25 font-mono text-[11px] text-on-surface"
                    />
                    <span className="text-outline">×</span>
                    <input
                      type="number"
                      min={64}
                      max={8000}
                      value={canvasH}
                      onChange={(e) => setCanvasH(Number(e.target.value))}
                      className="w-16 h-7 px-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/25 font-mono text-[11px] text-on-surface"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCanvas(
                          Math.max(64, Math.min(8000, Number(canvasW) || project.width)),
                          Math.max(64, Math.min(8000, Number(canvasH) || project.height)),
                          project.background,
                          project.cornerRadius
                        )
                      }
                      className="ml-auto px-2.5 py-1 rounded-lg bg-fuchsia-50/85 dark:bg-fuchsia-950/45 border border-fuchsia-200/70 dark:border-fuchsia-800/50 text-fuchsia-800 dark:text-fuchsia-200 text-[10px] font-medium cursor-pointer"
                    >
                      Resize
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {BG_SWATCHES.map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() =>
                          onUpdateCanvas(project.width, project.height, bg, project.cornerRadius)
                        }
                        style={bg !== 'transparent' ? { backgroundColor: bg } : undefined}
                        className={`w-5 h-5 rounded-full border cursor-pointer ${
                          bg === 'transparent'
                            ? 'bg-[radial-gradient(rgba(161,161,170,0.45)_1px,transparent_1px)] [background-size:5px_5px]'
                            : ''
                        } ${
                          project.background === bg
                            ? 'ring-2 ring-fuchsia-500/75 border-white'
                            : 'border-outline-variant/40'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              ),
            },
          ] as const
        ).map(({ id, label, icon: Icon, content }) => {
          const isOpen = openGroup === id;
          return (
            <div
              key={id}
              className="rounded-xl bg-surface-container-low/70 dark:bg-surface-container/60 border border-outline-variant/20 dark:border-white/[0.06] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setOpenGroup(isOpen ? null : id)}
                className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-medium text-on-surface cursor-pointer hover:bg-surface-container/60 dark:hover:bg-white/[0.04] transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 text-outline" />
                  <span>{label}</span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-outline transition-transform duration-150 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && <div className="px-3 pb-3 border-t border-outline-variant/15 dark:border-white/[0.05]">{content}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};
