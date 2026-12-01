import React from 'react';
import {
  Brush,
  Check,
  Crop,
  Eraser,
  MousePointer2,
  Pipette,
  Shapes,
  Type,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PhotoShapeLayer, PhotoToolId } from './engine/photoTypes';

const QUICK_COLORS = ['#18181b', '#ffffff', '#c084fc', '#fb7185', '#fbbf24', '#38bdf8'];

interface PhotoBottomDockProps {
  activeTool: PhotoToolId;
  onSelectTool: (tool: PhotoToolId) => void;
  zoom: number;
  onZoomChange: (z: number) => void;
  onFitScreen: () => void;
  brushSize: number;
  brushOpacity: number;
  brushColor: string;
  onBrushSizeChange: (v: number) => void;
  onBrushOpacityChange: (v: number) => void;
  onBrushColorChange: (c: string) => void;
  cropAspect: string;
  onCropAspectChange: (ratio: string) => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onInsertText: () => void;
  onInsertShape: (k: PhotoShapeLayer['shapeKind']) => void;
}

const DOCK_TOOLS: Array<{
  id: PhotoToolId;
  label: string;
  shortcut: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'select', label: 'Move & Transform', shortcut: 'V', icon: MousePointer2 },
  { id: 'crop', label: 'Crop Canvas', shortcut: 'C', icon: Crop },
  { id: 'brush', label: 'Brush', shortcut: 'B', icon: Brush },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
  { id: 'text', label: 'Add Text', shortcut: 'T', icon: Type },
  { id: 'shape', label: 'Add Shape', shortcut: 'U', icon: Shapes },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: Pipette },
];

export const PhotoBottomDock: React.FC<PhotoBottomDockProps> = ({
  activeTool,
  onSelectTool,
  zoom,
  onZoomChange,
  onFitScreen,
  brushSize,
  brushOpacity,
  brushColor,
  onBrushSizeChange,
  onBrushOpacityChange,
  onBrushColorChange,
  cropAspect,
  onCropAspectChange,
  onApplyCrop,
  onCancelCrop,
  onInsertText,
  onInsertShape,
}) => {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-4 select-none">
      {(activeTool === 'brush' || activeTool === 'eraser') && (
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-surface-container-lowest/95 dark:bg-surface-container/95 backdrop-blur-md border border-outline-variant/30 dark:border-white/[0.1] shadow-xl text-xs">
          <label className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <span>Size</span>
            <input
              type="range"
              min={2}
              max={120}
              value={brushSize}
              onChange={(e) => onBrushSizeChange(Number(e.target.value))}
              className="w-20 accent-fuchsia-600/85 dark:accent-fuchsia-300"
            />
            <span className="font-mono text-[10px] w-7 text-on-surface">{brushSize}</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <span>Opacity</span>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round(brushOpacity * 100)}
              onChange={(e) => onBrushOpacityChange(Number(e.target.value) / 100)}
              className="w-16 accent-fuchsia-600/85 dark:accent-fuchsia-300"
            />
          </label>
          {activeTool === 'brush' && (
            <div className="flex items-center gap-1">
              {QUICK_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onBrushColorChange(c)}
                  style={{ backgroundColor: c }}
                  className={`w-4 h-4 rounded-full border cursor-pointer ${
                    brushColor.toLowerCase() === c
                      ? 'ring-2 ring-fuchsia-500/70 border-white'
                      : 'border-outline-variant/40'
                  }`}
                />
              ))}
              <input
                type="color"
                value={brushColor}
                onChange={(e) => onBrushColorChange(e.target.value)}
                className="w-5 h-5 border-0 bg-transparent cursor-pointer"
              />
            </div>
          )}
        </div>
      )}

      {activeTool === 'crop' && (
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container-lowest/95 dark:bg-surface-container/95 backdrop-blur-md border border-outline-variant/30 dark:border-white/[0.1] shadow-xl text-xs">
          {['free', '1:1', '16:9', '4:5', '3:2'].map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => onCropAspectChange(ratio)}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                cropAspect === ratio
                  ? 'bg-fuchsia-50/90 dark:bg-fuchsia-950/50 text-fuchsia-800 dark:text-fuchsia-200 border border-fuchsia-200/70 dark:border-fuchsia-800/50'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {ratio === 'free' ? 'Free' : ratio}
            </button>
          ))}
          <div className="w-px h-4 bg-outline-variant/25" />
          <button
            type="button"
            onClick={onCancelCrop}
            className="p-1 rounded-full text-outline hover:text-on-surface hover:bg-surface-container cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onApplyCrop}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-fuchsia-50/90 dark:bg-fuchsia-950/50 text-fuchsia-800 dark:text-fuchsia-200 border border-fuchsia-200/70 dark:border-fuchsia-800/50 font-medium cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Apply</span>
          </button>
        </div>
      )}

      {activeTool === 'eyedropper' && (
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-lowest/95 dark:bg-surface-container/95 backdrop-blur-md border border-outline-variant/30 dark:border-white/[0.1] shadow-xl text-xs text-on-surface-variant">
          <span>Click artwork to pick color</span>
          <span
            style={{ backgroundColor: brushColor }}
            className="w-3.5 h-3.5 rounded-full border border-outline-variant/40"
          />
          <span className="font-mono text-[11px] text-on-surface">{brushColor}</span>
        </div>
      )}

      {/* Slim Floating Pill Dock */}
      <div className="pointer-events-auto flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-surface-container-lowest/95 dark:bg-surface-container/95 backdrop-blur-md border border-outline-variant/30 dark:border-white/[0.1] shadow-[0_10px_28px_rgba(15,23,42,0.12)] dark:shadow-[0_16px_42px_rgba(0,0,0,0.55)]">
        {DOCK_TOOLS.map((tool) => {
          const Icon = tool.icon;
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                if (tool.id === 'text') onInsertText();
                else if (tool.id === 'shape') onInsertShape('rect');
                else onSelectTool(tool.id);
              }}
              title={`${tool.label} (${tool.shortcut})`}
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                isActive
                  ? 'bg-fuchsia-50/90 dark:bg-fuchsia-950/50 text-fuchsia-800 dark:text-fuchsia-200 border border-fuchsia-200/75 dark:border-fuchsia-800/50 shadow-2xs'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container/70 dark:hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}

        <div className="w-px h-5 bg-outline-variant/25 dark:bg-white/[0.1] mx-1" />

        <div className="flex items-center gap-0.5 text-[11px] font-mono text-outline">
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(0.15, zoom / 1.2))}
            title="Zoom out"
            className="p-1.5 rounded-lg hover:bg-surface-container/70 dark:hover:bg-white/[0.06] hover:text-on-surface cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onFitScreen}
            title="Fit to screen"
            className="px-2 py-1 rounded-lg hover:bg-surface-container/70 dark:hover:bg-white/[0.06] text-on-surface cursor-pointer min-w-[44px] text-center"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(4, zoom * 1.2))}
            title="Zoom in"
            className="p-1.5 rounded-lg hover:bg-surface-container/70 dark:hover:bg-white/[0.06] hover:text-on-surface cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
