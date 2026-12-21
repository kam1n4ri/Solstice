import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  PhotoAdjustmentKind,
  PhotoAdjustmentParams,
  PhotoDocument,
  PhotoLayerEffects,
} from '@shared/types/photo';
import { PhotoHistogramData } from './engine/PhotoGpuRenderer';
import { createDefaultAdjustments } from './state/photoDefaults';
import { getSelectedLayer } from './state/photoLayerOps';
import {
  EFFECT_CATALOG,
  EFFECT_LABELS,
  EFFECT_PRESETS,
  getLayerEffectStack,
  PhotoStyleEffectKind,
} from './state/photoEffectOps';
import { AdjustmentEffectBody, StyleEffectBody } from './PhotoEffectCardBody';
import { cn } from '@/lib/utils';

interface PhotoEffectsPanelProps {
  doc: PhotoDocument;
  histogram: PhotoHistogramData | null;
  onAddEffect: (layerId: string, kind: PhotoAdjustmentKind) => void;
  onToggleEffectInStack: (layerId: string, kind: PhotoAdjustmentKind) => void;
  onResetEffectInStack: (layerId: string, kind: PhotoAdjustmentKind) => void;
  onRemoveEffectInStack: (layerId: string, kind: PhotoAdjustmentKind) => void;
  onAddStyleEffect: (layerId: string, styleKey: PhotoStyleEffectKind) => void;
  onToggleStyleEffect: (layerId: string, styleKey: PhotoStyleEffectKind) => void;
  onRemoveStyleEffect: (layerId: string, styleKey: PhotoStyleEffectKind) => void;
  onApplyPreset: (layerId: string, presetId: string) => void;
  onPreviewAdjustment: (patch: Partial<PhotoAdjustmentParams>) => void;
  onCommitAdjustment: (label: string) => void;
  onUpdateEffects: (layerId: string, effects: PhotoLayerEffects, commit?: boolean) => void;
  onAddEmptyAdjustmentLayer: () => void;
}

const CATEGORIES = ['Light & Tone', 'Color', 'Blur & Detail', 'Layer Styles'] as const;

/**
 * After Effects / Affinity-inspired modular Effects panel:
 * - Starts clean & empty on every layer (and on empty Adjustment Layers)
 * - Click "+ Add Effect" or "Presets" to stack only the effects you want
 * - Every effect card has its own Eye toggle, Collapse, Reset, and Remove controls
 */
export const PhotoEffectsPanel: React.FC<PhotoEffectsPanelProps> = ({
  doc,
  histogram,
  onAddEffect,
  onToggleEffectInStack,
  onResetEffectInStack,
  onRemoveEffectInStack,
  onAddStyleEffect,
  onToggleStyleEffect,
  onRemoveStyleEffect,
  onApplyPreset,
  onPreviewAdjustment,
  onCommitAdjustment,
  onUpdateEffects,
  onAddEmptyAdjustmentLayer,
}) => {
  const [menuMode, setMenuMode] = useState<'none' | 'effects' | 'presets'>('none');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const selected = getSelectedLayer(doc);
  const targetLayer = selected && selected.kind !== 'group' ? selected : null;

  useEffect(() => {
    setMenuMode('none');
  }, [targetLayer?.id]);

  if (!targetLayer) {
    return (
      <div className="p-4 space-y-3 text-center">
        <p className="text-[12px] text-[#848490]">
          Select any layer to add effects to it, or create an empty Adjustment Layer that affects everything below it.
        </p>
        <button
          type="button"
          onClick={onAddEmptyAdjustmentLayer}
          className="h-[30px] px-3.5 rounded-[8px] bg-[#624e94] hover:bg-[#705aa6] text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>New Adjustment Layer</span>
        </button>
      </div>
    );
  }

  const isAdjustmentLayer = targetLayer.kind === 'adjustment';
  const stack = getLayerEffectStack(targetLayer);
  const adj = targetLayer.adjustments || createDefaultAdjustments();
  const styleKeys: PhotoStyleEffectKind[] = [];
  if (!isAdjustmentLayer && targetLayer.effects) {
    if (targetLayer.effects.dropShadow) styleKeys.push('dropShadow');
    if (targetLayer.effects.outerGlow) styleKeys.push('outerGlow');
    if (targetLayer.effects.stroke) styleKeys.push('stroke');
  }

  const totalEffects = stack.length + styleKeys.length;
  const toggleCollapse = (key: string) =>
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="text-[12px] divide-y divide-white/[0.06]">
      {/* Target Layer Header + Add Effect / Presets Actions */}
      <div className="px-3.5 py-2.5 space-y-2.5">
        <div className="min-w-0">
          <div className="font-medium text-[#f2f2f6] truncate">{targetLayer.name}</div>
          <div className="text-[10.5px] text-[#848490]">
            {isAdjustmentLayer ? 'Affects all layers stacked below' : 'Applies to this layer only'}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMenuMode((m) => (m === 'effects' ? 'none' : 'effects'))}
            className={cn(
              'flex-1 h-[28px] px-2.5 rounded-[8px] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors',
              menuMode === 'effects'
                ? 'bg-[#6e58a6] text-white'
                : 'bg-[#34343b] hover:bg-[#3f3f48] text-[#f0f0f5]'
            )}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Effect</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuMode((m) => (m === 'presets' ? 'none' : 'presets'))}
            className={cn(
              'h-[28px] px-3 rounded-[8px] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors',
              menuMode === 'presets'
                ? 'bg-[#6e58a6] text-white'
                : 'bg-[#2f2f35] hover:bg-[#3a3a42] text-[#d2d2dc]'
            )}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Presets</span>
          </button>
        </div>

        {/* Inline Effect Picker Menu */}
        {menuMode === 'effects' && (
          <div className="rounded-[9px] bg-[#1c1c20] p-1.5 space-y-2 max-h-[260px] overflow-y-auto photo-scroll">
            {CATEGORIES.map((cat) => {
              const items = EFFECT_CATALOG.filter(
                (i) => i.category === cat && (!i.isLayerStyle || !isAdjustmentLayer)
              );
              if (items.length === 0) return null;
              return (
                <div key={cat} className="space-y-0.5">
                  <div className="px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#72727e]">
                    {cat}
                  </div>
                  {items.map((item) => {
                    const alreadyAdded = item.isLayerStyle
                      ? styleKeys.includes(item.id as PhotoStyleEffectKind)
                      : stack.some((e) => e.kind === item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (item.isLayerStyle) {
                            onAddStyleEffect(targetLayer.id, item.id as PhotoStyleEffectKind);
                          } else {
                            onAddEffect(targetLayer.id, item.id as PhotoAdjustmentKind);
                          }
                          setMenuMode('none');
                        }}
                        className="w-full px-2 py-1.5 rounded-[6px] text-left text-[12px] text-[#e4e4ec] hover:bg-[#624e94] hover:text-white flex items-center justify-between cursor-pointer transition-colors"
                      >
                        <span>{item.label}</span>
                        {alreadyAdded && <Check className="w-3.5 h-3.5 text-[#baa4eb]" />}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {/* Inline Presets Menu */}
        {menuMode === 'presets' && (
          <div className="rounded-[9px] bg-[#1c1c20] p-1.5 space-y-0.5">
            {EFFECT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onApplyPreset(targetLayer.id, preset.id);
                  setMenuMode('none');
                }}
                className="w-full px-2.5 py-1.5 rounded-[6px] text-left text-[12px] text-[#e4e4ec] hover:bg-[#624e94] hover:text-white flex items-center justify-between cursor-pointer transition-colors"
              >
                <span>{preset.label}</span>
                <span className="text-[10.5px] opacity-60">{preset.effects.length} effects</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Added Effects Stack */}
      <div className="p-2.5 space-y-2">
        {totalEffects === 0 ? (
          <div className="py-6 px-3 text-center space-y-1.5">
            <p className="text-[12px] text-[#9898a6]">No effects added yet</p>
            <p className="text-[11px] text-[#6e6e7a]">
              Click <span className="text-[#c6c6d0]">Add Effect</span> or pick a preset above.
            </p>
          </div>
        ) : (
          <>
            {stack.map((entry) => {
              const cardKey = `${targetLayer.id}-${entry.kind}`;
              const isCollapsed = Boolean(collapsed[cardKey]);
              return (
                <div
                  key={entry.kind}
                  className={cn(
                    'rounded-[9px] bg-[#1e1e23] overflow-hidden transition-opacity',
                    !entry.enabled && 'opacity-55'
                  )}
                >
                  <div className="h-[32px] px-2 flex items-center justify-between gap-1 bg-[#222228]">
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleEffectInStack(targetLayer.id, entry.kind)}
                        title={entry.enabled ? 'Disable effect' : 'Enable effect'}
                        className="w-5 h-5 rounded inline-flex items-center justify-center text-[#9898a6] hover:text-white cursor-pointer shrink-0"
                      >
                        {entry.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCollapse(cardKey)}
                        className="flex items-center gap-1 min-w-0 text-[12px] font-medium text-[#ececf2] hover:text-white cursor-pointer"
                      >
                        {isCollapsed ? <ChevronRight className="w-3.5 h-3.5 text-[#80808c]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#80808c]" />}
                        <span className="truncate">{EFFECT_LABELS[entry.kind]}</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResetEffectInStack(targetLayer.id, entry.kind)}
                        title="Reset effect"
                        className="w-5 h-5 rounded inline-flex items-center justify-center text-[#7e7e8c] hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveEffectInStack(targetLayer.id, entry.kind)}
                        title="Remove effect"
                        className="w-5 h-5 rounded inline-flex items-center justify-center text-[#7e7e8c] hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {!isCollapsed && (
                    <div className="p-2.5">
                      <AdjustmentEffectBody
                        kind={entry.kind}
                        adj={adj}
                        histogram={histogram}
                        onPreviewAdjustment={onPreviewAdjustment}
                        onCommitAdjustment={onCommitAdjustment}
                      />
                    </div>
                  )}
                </div>
              );
            })}

            {styleKeys.map((styleKey) => {
              const cardKey = `${targetLayer.id}-${styleKey}`;
              const isCollapsed = Boolean(collapsed[cardKey]);
              const styleObj = targetLayer.effects?.[styleKey];
              const isEnabled = Boolean(styleObj?.enabled);
              return (
                <div
                  key={styleKey}
                  className={cn(
                    'rounded-[9px] bg-[#1e1e23] overflow-hidden transition-opacity',
                    !isEnabled && 'opacity-55'
                  )}
                >
                  <div className="h-[32px] px-2 flex items-center justify-between gap-1 bg-[#222228]">
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleStyleEffect(targetLayer.id, styleKey)}
                        title={isEnabled ? 'Disable style' : 'Enable style'}
                        className="w-5 h-5 rounded inline-flex items-center justify-center text-[#9898a6] hover:text-white cursor-pointer shrink-0"
                      >
                        {isEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCollapse(cardKey)}
                        className="flex items-center gap-1 min-w-0 text-[12px] font-medium text-[#ececf2] hover:text-white cursor-pointer"
                      >
                        {isCollapsed ? <ChevronRight className="w-3.5 h-3.5 text-[#80808c]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#80808c]" />}
                        <span className="truncate">{EFFECT_LABELS[styleKey]}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveStyleEffect(targetLayer.id, styleKey)}
                      title="Remove effect"
                      className="w-5 h-5 rounded inline-flex items-center justify-center text-[#7e7e8c] hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {!isCollapsed && targetLayer.effects && (
                    <div className="p-2.5">
                      <StyleEffectBody
                        styleKey={styleKey}
                        effects={targetLayer.effects}
                        onUpdateEffects={(fx, commit) => onUpdateEffects(targetLayer.id, fx, commit)}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>

      {/* Quick shortcut to create a global Adjustment Layer when viewing a normal layer */}
      {!isAdjustmentLayer && (
        <div className="px-3.5 py-2.5">
          <button
            type="button"
            onClick={onAddEmptyAdjustmentLayer}
            className="w-full h-[26px] rounded-[7px] bg-[#2e2e34] hover:bg-[#383840] text-[#c4c4d0] hover:text-white text-[11.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-[#baa4eb]" />
            <span>New Global Adjustment Layer</span>
          </button>
        </div>
      )}
    </div>
  );
};
