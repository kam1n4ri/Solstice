import React from 'react';
import { motion } from 'motion/react';
import {
  Download,
  FolderOpen,
  ImagePlus,
  Plus,
  Redo2,
  Ruler,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PhotoTabState } from './state/usePhotoWorkspace';
import { cn } from '@/lib/utils';

interface PhotoTabBarProps {
  tabs: PhotoTabState[];
  activeTabId: string | null;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  showRulers: boolean;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewCanvas: () => void;
  onOpenImage: () => void;
  onPlaceLayer: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleRulers: () => void;
  onFitView: () => void;
  onZoom100: () => void;
  onZoomStep: (mult: number) => void;
  onOpenExport: () => void;
}

/** Ref #1 & #2 borderless matte top header bar with smooth capsule tabs and zoom controls. */
export const PhotoTabBar: React.FC<PhotoTabBarProps> = ({
  tabs,
  activeTabId,
  zoom,
  canUndo,
  canRedo,
  showRulers,
  onSelectTab,
  onCloseTab,
  onNewCanvas,
  onOpenImage,
  onPlaceLayer,
  onUndo,
  onRedo,
  onToggleRulers,
  onFitView,
  onZoom100,
  onZoomStep,
  onOpenExport,
}) => {
  const hasActive = Boolean(activeTabId);
  const zoomPct = Math.round(zoom * 1000) / 10;

  return (
    <header className="h-[44px] shrink-0 bg-[#242427] rounded-[13px] flex items-center justify-between px-3 gap-3 z-30">
      {/* Left: Borderless matte action buttons + Capsule Document Tabs */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto photo-scroll">
        <button
          type="button"
          onClick={onNewCanvas}
          title="New Canvas (Ctrl+N)"
          className="h-[28px] w-[28px] rounded-full inline-flex items-center justify-center bg-[#323237] hover:bg-[#3d3d44] text-[#d8d8e0] hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenImage}
          title="Open Image or Project (Ctrl+O)"
          className="h-[28px] w-[28px] rounded-full inline-flex items-center justify-center text-[#b0b0ba] hover:text-white hover:bg-[#323237] transition-colors shrink-0 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
        </button>

        {hasActive && (
          <button
            type="button"
            onClick={onPlaceLayer}
            title="Place Image as Layer"
            className="h-[28px] w-[28px] rounded-full inline-flex items-center justify-center text-[#b0b0ba] hover:text-white hover:bg-[#323237] transition-colors shrink-0 cursor-pointer mr-1"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-1.5 min-w-0">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTab(tab.id)}
                className={cn(
                  'group relative h-[29px] max-w-[360px] px-3.5 rounded-full flex items-center gap-2 text-[12.5px] cursor-pointer transition-colors shrink-0',
                  active
                    ? 'text-[#f4f4f7]'
                    : 'text-[#9898a2] hover:text-[#e4e4ea] hover:bg-[#2e2e33]'
                )}
              >
                {active && (
                  <motion.div
                    layoutId="photo-active-tab-bg"
                    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    className="absolute inset-0 rounded-full bg-[#34343a]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5 truncate photo-tabular">
                  {tab.dirty && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#a288db] shrink-0" />
                  )}
                  <span className="font-medium truncate">{tab.doc.title}</span>
                  {active && (
                    <span className="text-[#a0a0aa] font-normal">
                      @ {zoomPct}% (RGB/8)
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  aria-label={`Close ${tab.doc.title}`}
                  className={cn(
                    'relative z-10 w-[18px] h-[18px] rounded-full inline-flex items-center justify-center text-[#9898a2] hover:text-white hover:bg-white/[0.14] transition-opacity cursor-pointer',
                    active ? 'opacity-75 hover:opacity-100' : 'opacity-0 group-hover:opacity-100'
                  )}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: Borderless Matte Undo/Redo + Rulers + Ref #2 Zoom Capsules + Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        {hasActive && (
          <>
            <div className="inline-flex items-center p-0.5 rounded-full bg-[#1e1e21]">
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                title="Undo (Ctrl+Z)"
                className="h-[25px] w-[28px] rounded-full inline-flex items-center justify-center text-[#d2d2dc] hover:text-white hover:bg-[#323237] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title="Redo (Ctrl+Shift+Z)"
                className="h-[25px] w-[28px] rounded-full inline-flex items-center justify-center text-[#d2d2dc] hover:text-white hover:bg-[#323237] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleRulers}
              title="Toggle Pixel Rulers (Ctrl+R)"
              className={cn(
                'h-[29px] w-[29px] rounded-full inline-flex items-center justify-center transition-colors cursor-pointer',
                showRulers
                  ? 'bg-[#3d3d45] text-white'
                  : 'bg-[#303035] text-[#c8c8d2] hover:text-white hover:bg-[#3a3a41]'
              )}
            >
              <Ruler className="w-3.5 h-3.5" />
            </button>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={onFitView}
                title="Fit to Screen (Ctrl+0)"
                className="h-[29px] px-3 rounded-full text-[12px] font-medium text-[#ececf0] bg-[#323237] hover:bg-[#3d3d44] transition-colors cursor-pointer"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={onZoom100}
                title="Actual Pixels 100% (Ctrl+1)"
                className="h-[29px] px-3 rounded-full text-[12px] font-medium photo-tabular text-[#ececf0] bg-[#323237] hover:bg-[#3d3d44] transition-colors cursor-pointer"
              >
                100%
              </button>
              <button
                type="button"
                onClick={() => onZoomStep(0.8)}
                title="Zoom Out (Ctrl+-)"
                className="h-[29px] w-[29px] rounded-full inline-flex items-center justify-center text-[#d2d2dc] hover:text-white bg-[#323237] hover:bg-[#3d3d44] transition-colors cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoomStep(1.25)}
                title="Zoom In (Ctrl++)"
                className="h-[29px] w-[29px] rounded-full inline-flex items-center justify-center text-[#d2d2dc] hover:text-white bg-[#323237] hover:bg-[#3d3d44] transition-colors cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenExport}
              title="Export Full Resolution (Ctrl+E)"
              className="h-[29px] px-3.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium bg-[#3b3b42] hover:bg-[#474750] text-white transition-colors cursor-pointer ml-0.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </>
        )}
      </div>
    </header>
  );
};
