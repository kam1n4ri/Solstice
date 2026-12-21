import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { History } from 'lucide-react';
import {
  PhotoAdjustmentKind,
  PhotoAdjustmentParams,
  PhotoBlendMode,
  PhotoDocument,
  PhotoGradientData,
  PhotoLayerEffects,
  PhotoLayerMask,
  PhotoLayerTransform,
  PhotoShapeData,
  PhotoTextStyle,
} from '@shared/types/photo';
import { PhotoHistogramData } from './engine/PhotoGpuRenderer';
import { PhotoHistoryEntry } from './state/usePhotoWorkspace';
import { PhotoFontOption } from './state/usePhotoFonts';
import { PhotoPropertiesPanel } from './PhotoPropertiesPanel';
import { PhotoEffectsPanel } from './PhotoEffectsPanel';
import { PhotoColorWheel } from './PhotoColorWheel';
import { PhotoLayersPanel } from './PhotoLayersPanel';
import { getSelectedLayer } from './state/photoLayerOps';
import { PhotoStyleEffectKind } from './state/photoEffectOps';
import { cn } from '@/lib/utils';

export type InspectorTabId = 'properties' | 'effects' | 'color';

interface PhotoInspectorProps {
  doc: PhotoDocument | null;
  fonts: PhotoFontOption[];
  activeTab: InspectorTabId;
  onSelectTab: (tab: InspectorTabId) => void;
  history: PhotoHistoryEntry[];
  historyIndex: number;
  onJumpHistory: (idx: number) => void;
  histogram: PhotoHistogramData | null;
  foregroundColor: string;
  backgroundColor: string;
  onChangeForeground: (hex: string, commit?: boolean) => void;
  onChangeBackground: (hex: string) => void;
  getThumbnail: (assetId?: string, layerId?: string) => string | undefined;
  onSelectLayer: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onToggleLock: (id: string) => void;
  onToggleGroupExpand: (id: string) => void;
  onRenameLayer: (id: string, name: string) => void;
  onChangeBlendMode: (id: string, mode: PhotoBlendMode) => void;
  onPreviewOpacity: (id: string, opacity: number) => void;
  onCommitOpacity: () => void;
  onReorderLayer: (sourceId: string, targetIndex: number) => void;
  onAddEmptyAdjustmentLayer: () => void;
  onAddEffect: (layerId: string, kind: PhotoAdjustmentKind) => void;
  onToggleEffectInStack: (layerId: string, kind: PhotoAdjustmentKind) => void;
  onResetEffectInStack: (layerId: string, kind: PhotoAdjustmentKind) => void;
  onRemoveEffectInStack: (layerId: string, kind: PhotoAdjustmentKind) => void;
  onAddStyleEffect: (layerId: string, styleKey: PhotoStyleEffectKind) => void;
  onRemoveStyleEffect: (layerId: string, styleKey: PhotoStyleEffectKind) => void;
  onApplyPreset: (layerId: string, presetId: string) => void;
  onAddSolidLayer: () => void;
  onAddGroup: () => void;
  onPlaceImage: () => void;
  onToggleMask: (id: string) => void;
  onToggleEffect: (id: string, kind: keyof PhotoLayerEffects) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onPreviewTransform: (layerId: string, patch: Partial<PhotoLayerTransform>) => void;
  onCommitTransform: (label: string) => void;
  onFlipLayer: (axis: 'x' | 'y') => void;
  onFitLayerToCanvas: () => void;
  onResetLayerTransform: () => void;
  onUpdateMask: (layerId: string, mask: PhotoLayerMask | null, commit?: boolean) => void;
  onChangeDocBackground: (bg: PhotoDocument['background']) => void;
  onUpdateText: (layerId: string, patch: Partial<PhotoTextStyle>, commit?: boolean) => void;
  onUpdateShape: (layerId: string, patch: Partial<PhotoShapeData>, commit?: boolean) => void;
  onUpdateGradient: (layerId: string, patch: Partial<PhotoGradientData>, commit?: boolean) => void;
  onUpdateEffects: (layerId: string, effects: PhotoLayerEffects, commit?: boolean) => void;
  onStartEditText: (layerId: string) => void;
  onStartPaintMask: () => void;
  onPreviewAdjustment: (patch: Partial<PhotoAdjustmentParams>) => void;
  onCommitAdjustment: (label: string) => void;
}

const TABS: Array<{ id: InspectorTabId; label: string }> = [
  { id: 'properties', label: 'Properties' },
  { id: 'effects', label: 'Effects' },
  { id: 'color', label: 'Color' },
];

/** Ref #1 & #2 matte right inspector with draggable vertical split & sidebar width resize. */
export const PhotoInspector: React.FC<PhotoInspectorProps> = (props) => {
  const { doc, activeTab, onSelectTab, history, historyIndex, onJumpHistory } = props;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('solstice_photo_inspector_width'));
    return Number.isFinite(saved) && saved >= 270 && saved <= 480 ? saved : 344;
  });
  const [topSplitPct, setTopSplitPct] = useState<number>(() => {
    const saved = Number(localStorage.getItem('solstice_photo_inspector_split'));
    return Number.isFinite(saved) && saved >= 20 && saved <= 82 ? saved : 54;
  });
  const [resizingMode, setResizingMode] = useState<'width' | 'split' | null>(null);
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!resizingMode) return;
    const onMove = (e: PointerEvent) => {
      if (resizingMode === 'width') {
        const nextW = Math.max(270, Math.min(480, Math.round(window.innerWidth - e.clientX - 6)));
        setSidebarWidth(nextW);
        localStorage.setItem('solstice_photo_inspector_width', String(nextW));
      } else if (resizingMode === 'split' && asideRef.current) {
        const rect = asideRef.current.getBoundingClientRect();
        const pct = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
        const clamped = Math.max(20, Math.min(82, Math.round(pct * 10) / 10));
        setTopSplitPct(clamped);
        localStorage.setItem('solstice_photo_inspector_split', String(clamped));
      }
    };
    const onUp = () => setResizingMode(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [resizingMode]);

  const selectedLayer = getSelectedLayer(doc);

  return (
    <aside
      ref={asideRef}
      style={{ width: sidebarWidth }}
      className="relative shrink-0 flex flex-col min-h-0"
    >
      {/* Left-edge horizontal width resize handle */}
      <div
        onPointerDown={(e) => {
          e.preventDefault();
          setResizingMode('width');
        }}
        onDoubleClick={() => {
          setSidebarWidth(344);
          localStorage.setItem('solstice_photo_inspector_width', '344');
        }}
        title="Drag to resize sidebar width · Double-click to reset"
        className="group absolute -left-[6px] top-2 bottom-2 w-[8px] z-30 cursor-col-resize flex items-center justify-center"
      >
        <div
          className={cn(
            'w-[3px] h-10 rounded-full transition-colors',
            resizingMode === 'width' ? 'bg-[#8f74c9]' : 'bg-transparent group-hover:bg-[#52525e]'
          )}
        />
      </div>

      {/* Top Panel Card: Resizable height */}
      <div
        style={{ height: `${topSplitPct}%` }}
        className="flex flex-col shrink-0 bg-[#27272b] rounded-[14px] overflow-hidden min-h-[140px]"
      >
        <div className="h-[40px] shrink-0 px-2.5 border-b border-white/[0.05] flex items-center justify-between gap-2">
          {historyOpen ? (
            <div className="flex items-center justify-between w-full px-1">
              <span className="text-[12.5px] font-medium text-[#f2f2f5]">History</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="h-[24px] px-2.5 rounded-[7px] text-[11.5px] text-[#b0b0ba] hover:text-white hover:bg-[#38383f] cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="inline-flex items-center p-0.5 rounded-[9px] bg-[#1c1c1f]">
                {TABS.map((t) => {
                  const isActive = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectTab(t.id)}
                      className={cn(
                        'relative h-[26px] px-3 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer',
                        isActive ? 'text-white' : 'text-[#9696a0] hover:text-[#e4e4ea]'
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="photo-inspector-tab-pill"
                          transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                          className="absolute inset-0 rounded-[7px] bg-[#36363d]"
                        />
                      )}
                      <span className="relative z-10">{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={!doc}
                onClick={() => setHistoryOpen(true)}
                title="History Stack"
                className="w-[28px] h-[28px] rounded-[8px] inline-flex items-center justify-center text-[#9898a2] hover:text-white hover:bg-[#36363d] disabled:opacity-30 transition-colors cursor-pointer shrink-0"
              >
                <History className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        <div className="overflow-y-auto photo-scroll">
          {!doc ? (
            <div className="px-4 py-8 text-[12px] text-[#7a7a85] text-center">
              Open or create a canvas to inspect properties and adjustments.
            </div>
          ) : historyOpen ? (
            <div className="py-1.5">
              {history.map((entry, idx) => {
                const isCurrent = idx === historyIndex;
                const isFuture = idx > historyIndex;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onJumpHistory(idx)}
                    className={cn(
                      'w-full px-3.5 py-2 text-left text-[12.5px] flex items-center justify-between transition-colors cursor-pointer',
                      isCurrent
                        ? 'bg-[#624e94] text-white font-medium'
                        : isFuture
                          ? 'text-[#72727c] hover:bg-white/[0.04]'
                          : 'text-[#e0e0e6] hover:bg-white/[0.05]'
                    )}
                  >
                    <span className="truncate">{entry.label}</span>
                    <span className="text-[11px] opacity-60 photo-tabular">#{idx + 1}</span>
                  </button>
                );
              })}
            </div>
          ) : activeTab === 'properties' ? (
            <PhotoPropertiesPanel
              doc={doc}
              fonts={props.fonts}
              onPreviewTransform={props.onPreviewTransform}
              onCommitTransform={props.onCommitTransform}
              onFlipLayer={props.onFlipLayer}
              onFitLayerToCanvas={props.onFitLayerToCanvas}
              onResetLayerTransform={props.onResetLayerTransform}
              onUpdateMask={props.onUpdateMask}
              onChangeDocBackground={props.onChangeDocBackground}
              onUpdateText={props.onUpdateText}
              onUpdateShape={props.onUpdateShape}
              onUpdateGradient={props.onUpdateGradient}
              onStartEditText={props.onStartEditText}
              onStartPaintMask={props.onStartPaintMask}
            />
          ) : activeTab === 'effects' ? (
            <PhotoEffectsPanel
              doc={doc}
              histogram={props.histogram}
              onAddEffect={props.onAddEffect}
              onToggleEffectInStack={props.onToggleEffectInStack}
              onResetEffectInStack={props.onResetEffectInStack}
              onRemoveEffectInStack={props.onRemoveEffectInStack}
              onAddStyleEffect={props.onAddStyleEffect}
              onToggleStyleEffect={props.onToggleEffect}
              onRemoveStyleEffect={props.onRemoveStyleEffect}
              onApplyPreset={props.onApplyPreset}
              onPreviewAdjustment={props.onPreviewAdjustment}
              onCommitAdjustment={props.onCommitAdjustment}
              onUpdateEffects={props.onUpdateEffects}
              onAddEmptyAdjustmentLayer={props.onAddEmptyAdjustmentLayer}
            />
          ) : (
            <PhotoColorWheel
              foregroundColor={
                selectedLayer?.kind === 'text' && selectedLayer.textData
                  ? selectedLayer.textData.color
                  : selectedLayer?.kind === 'shape' && selectedLayer.shapeData
                    ? selectedLayer.shapeData.shapeKind === 'line'
                      ? selectedLayer.shapeData.strokeColor
                      : selectedLayer.shapeData.fillColor
                    : selectedLayer?.kind === 'solid' && selectedLayer.fillColor
                      ? selectedLayer.fillColor
                      : props.foregroundColor
              }
              backgroundColor={props.backgroundColor}
              targetLabel={
                selectedLayer?.kind === 'text'
                  ? `Text · ${selectedLayer.name}`
                  : selectedLayer?.kind === 'shape'
                    ? selectedLayer.shapeData?.shapeKind === 'line'
                      ? `Line Stroke · ${selectedLayer.name}`
                      : `Shape Fill · ${selectedLayer.name}`
                    : selectedLayer?.kind === 'solid'
                      ? `Solid Fill · ${selectedLayer.name}`
                      : 'Foreground Swatch'
              }
              onChangeForeground={props.onChangeForeground}
              onChangeBackground={props.onChangeBackground}
            />
          )}
        </div>
      </div>

      {/* Draggable vertical split divider between Inspector and Layers */}
      <div
        onPointerDown={(e) => {
          e.preventDefault();
          setResizingMode('split');
        }}
        onDoubleClick={() => {
          setTopSplitPct(54);
          localStorage.setItem('solstice_photo_inspector_split', '54');
        }}
        title="Drag up or down to resize panels · Double-click to reset"
        className="group h-[8px] shrink-0 cursor-row-resize flex items-center justify-center"
      >
        <div
          className={cn(
            'h-[3px] w-10 rounded-full transition-colors',
            resizingMode === 'split' ? 'bg-[#8f74c9]' : 'bg-transparent group-hover:bg-[#52525e]'
          )}
        />
      </div>

      {/* Bottom Panel: Dedicated Full-Height Layers Panel */}
      {doc ? (
        <PhotoLayersPanel
          doc={doc}
          getThumbnail={props.getThumbnail}
          onSelectLayer={props.onSelectLayer}
          onToggleVisible={props.onToggleVisible}
          onToggleLock={props.onToggleLock}
          onToggleGroupExpand={props.onToggleGroupExpand}
          onRenameLayer={props.onRenameLayer}
          onChangeBlendMode={props.onChangeBlendMode}
          onPreviewOpacity={props.onPreviewOpacity}
          onCommitOpacity={props.onCommitOpacity}
          onReorderLayer={props.onReorderLayer}
          onAddEmptyAdjustmentLayer={props.onAddEmptyAdjustmentLayer}
          onAddSolidLayer={props.onAddSolidLayer}
          onAddGroup={props.onAddGroup}
          onPlaceImage={props.onPlaceImage}
          onToggleMask={props.onToggleMask}
          onToggleEffect={props.onToggleEffect}
          onToggleEffectInStack={props.onToggleEffectInStack}
          onDuplicateLayer={props.onDuplicateLayer}
          onDeleteLayer={props.onDeleteLayer}
          onFocusEffectsTab={() => {
            setHistoryOpen(false);
            onSelectTab('effects');
          }}
        />
      ) : (
        <div className="flex-1 flex flex-col bg-[#27272b] rounded-[14px] overflow-hidden">
          <div className="h-[38px] px-3.5 border-b border-white/[0.05] flex items-center">
            <span className="text-[12.5px] font-medium text-[#f2f2f5]">Layers</span>
          </div>
          <div className="flex-1 flex items-center justify-center text-[12px] text-[#7a7a85] px-5 text-center">
            Layers appear here once a document is open.
          </div>
        </div>
      )}
    </aside>
  );
};
