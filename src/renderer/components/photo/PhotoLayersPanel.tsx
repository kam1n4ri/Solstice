import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Folder,
  FolderPlus,
  ImagePlus,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  PhotoAdjustmentKind,
  PhotoBlendMode,
  PhotoDocument,
  PhotoLayer,
  PhotoLayerEffects,
} from '@shared/types/photo';
import {
  AdjustmentLayerIcon,
  CurvesLayerIcon,
  LayerMaskIcon,
  LevelsLayerIcon,
} from './PhotoToolIcons';
import { PhotoDropdown } from './PhotoControls';
import { PhotoDragValue } from './PhotoDragValue';
import { BLEND_MODE_OPTIONS } from './state/photoDefaults';
import { getSelectedLayer, hasActiveEffects, isTransformableLayer } from './state/photoLayerOps';
import { EFFECT_LABELS, getLayerEffectStack } from './state/photoEffectOps';
import { cn } from '@/lib/utils';

interface PhotoLayersPanelProps {
  doc: PhotoDocument;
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
  onAddSolidLayer: () => void;
  onAddGroup: () => void;
  onPlaceImage: () => void;
  onToggleMask: (id: string) => void;
  onToggleEffect: (id: string, kind: keyof PhotoLayerEffects) => void;
  onToggleEffectInStack: (id: string, kind: PhotoAdjustmentKind) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onFocusEffectsTab: () => void;
}

const BLEND_DROPDOWN_OPTIONS = BLEND_MODE_OPTIONS.map((opt, idx) => ({
  value: opt.value,
  label: opt.label,
  dividerBefore: idx > 0 && opt.group !== BLEND_MODE_OPTIONS[idx - 1].group,
}));

export const PhotoLayersPanel: React.FC<PhotoLayersPanelProps> = ({
  doc,
  getThumbnail,
  onSelectLayer,
  onToggleVisible,
  onToggleLock,
  onToggleGroupExpand,
  onRenameLayer,
  onChangeBlendMode,
  onPreviewOpacity,
  onCommitOpacity,
  onReorderLayer,
  onAddEmptyAdjustmentLayer,
  onAddSolidLayer,
  onAddGroup,
  onPlaceImage,
  onToggleMask,
  onToggleEffect,
  onToggleEffectInStack,
  onDuplicateLayer,
  onDeleteLayer,
  onFocusEffectsTab,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pointerDragRef = useRef<{
    layerId: string;
    startY: number;
    active: boolean;
    slot: number | null;
  } | null>(null);

  useEffect(() => {
    const onWindowMove = (e: PointerEvent) => {
      const pd = pointerDragRef.current;
      if (!pd) return;
      if (!pd.active) {
        if (Math.abs(e.clientY - pd.startY) < 5) return;
        pd.active = true;
        setDragId(pd.layerId);
      }
      const container = listRef.current;
      if (!container) return;
      const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-layer-index]'));
      if (rows.length === 0) return;

      let chosenSlot = doc.layers.length;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        const idx = Number(row.dataset.layerIndex);
        const midY = rect.top + rect.height * 0.5;
        if (e.clientY < midY) {
          chosenSlot = idx;
          break;
        }
        chosenSlot = idx + 1;
      }
      pd.slot = chosenSlot;
      setDropSlot(chosenSlot);
    };

    const onWindowUp = () => {
      const pd = pointerDragRef.current;
      if (!pd) return;
      pointerDragRef.current = null;
      if (pd.active && pd.slot !== null) {
        const fromIdx = doc.layers.findIndex((l) => l.id === pd.layerId);
        if (fromIdx >= 0 && pd.slot !== fromIdx && pd.slot !== fromIdx + 1) {
          onReorderLayer(pd.layerId, pd.slot);
        }
      }
      setDragId(null);
      setDropSlot(null);
    };

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowUp);
    return () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);
    };
  }, [doc.layers, onReorderLayer]);

  const selected = getSelectedLayer(doc);
  const layerMap = new Map(doc.layers.map((l) => [l.id, l]));

  const isCollapsedChild = (l: PhotoLayer): boolean => {
    let cur = l.parentId ? layerMap.get(l.parentId) : undefined;
    while (cur) {
      if (cur.expanded === false) return true;
      cur = cur.parentId ? layerMap.get(cur.parentId) : undefined;
    }
    return false;
  };

  const depthOf = (l: PhotoLayer): number => {
    let d = 0;
    let cur = l.parentId ? layerMap.get(l.parentId) : undefined;
    while (cur && d < 4) {
      d++;
      cur = cur.parentId ? layerMap.get(cur.parentId) : undefined;
    }
    return d;
  };

  const visibleRows = doc.layers.filter((l) => {
    if (isCollapsedChild(l)) return false;
    if (query.trim() && !l.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  const renderThumb = (layer: PhotoLayer) => {
    if (layer.kind === 'group') {
      return (
        <div className="w-[36px] h-[26px] rounded-[4px] bg-[#34343a] flex items-center justify-center text-[#d2d2dc] shrink-0">
          <Folder className="w-4 h-4 fill-current/20" />
        </div>
      );
    }
    if (layer.kind === 'adjustment') {
      return (
        <div className="w-[36px] h-[26px] rounded-[4px] bg-[#34343a] flex items-center justify-center text-[#ececf0] shrink-0">
          {layer.adjustmentKind === 'curves' ? (
            <CurvesLayerIcon className="w-4 h-4" />
          ) : layer.adjustmentKind === 'levels' ? (
            <LevelsLayerIcon className="w-4 h-4" />
          ) : (
            <AdjustmentLayerIcon className="w-4 h-4" />
          )}
        </div>
      );
    }
    if (layer.kind === 'text') {
      return (
        <div className="w-[36px] h-[26px] rounded-[4px] bg-[#1c1c1f] flex items-center justify-center text-[#f0f0f4] font-serif text-[15px] font-semibold shrink-0">
          T
        </div>
      );
    }
    if (layer.kind === 'gradient' && layer.gradientData) {
      const g = layer.gradientData;
      return (
        <div
          className="w-[36px] h-[26px] rounded-[4px] ring-1 ring-black/40 shrink-0"
          style={{
            background: `linear-gradient(${g.angle}deg, ${g.stops.map((s) => `${s.color} ${Math.round(s.offset * 100)}%`).join(', ')})`,
          }}
        />
      );
    }
    if (layer.kind === 'shape') {
      const thumb = getThumbnail(undefined, layer.id);
      return (
        <div className="w-[36px] h-[26px] rounded-[4px] photo-checker ring-1 ring-black/45 overflow-hidden shrink-0 flex items-center justify-center">
          {thumb && <img src={thumb} alt="" className="w-full h-full object-contain" draggable={false} />}
        </div>
      );
    }
    if (layer.kind === 'solid') {
      return (
        <div
          className="w-[36px] h-[26px] rounded-[4px] ring-1 ring-black/40 shrink-0"
          style={{ backgroundColor: layer.fillColor || '#ffffff' }}
        />
      );
    }
    const thumb = getThumbnail(layer.assetId, layer.id);
    return (
      <div className="w-[36px] h-[26px] rounded-[4px] photo-checker ring-1 ring-black/45 overflow-hidden shrink-0 flex items-center justify-center">
        {thumb && <img src={thumb} alt="" className="w-full h-full object-cover" draggable={false} />}
      </div>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-[#27272b] rounded-[14px] overflow-hidden">
      {/* Header */}
      <div className="h-[38px] shrink-0 px-3.5 border-b border-white/[0.05] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[12.5px] font-medium text-[#f2f2f5]">Layers</span>
          <span className="text-[11px] text-[#848490] photo-tabular">{doc.layers.length}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((v) => !v);
            if (searchOpen) setQuery('');
          }}
          title="Filter layers"
          className={`w-[26px] h-[26px] rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer ${
            searchOpen ? 'bg-[#3c3c44] text-white' : 'text-[#9898a2] hover:text-white hover:bg-[#36363c]'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      </div>

      {searchOpen && (
        <div className="px-3.5 py-2 border-b border-white/[0.05]">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter layers..."
            autoFocus
            className="photo-input-field w-full h-[28px] px-2.5 text-[12px]"
          />
        </div>
      )}

      {/* Borderless Matte Blend Mode + Ref #2 Filled Blue Opacity Slider */}
      <div className="px-3.5 py-2.5 border-b border-white/[0.06] space-y-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="text-[12px] text-[#9898a2] shrink-0 w-[44px]">Blend</span>
          <PhotoDropdown
            value={selected?.blendMode ?? 'normal'}
            disabled={!selected || selected.kind === 'group'}
            options={BLEND_DROPDOWN_OPTIONS}
            onChange={(mode) => selected && onChangeBlendMode(selected.id, mode)}
            className="flex-1"
            menuWidthClass="w-[196px]"
          />
        </div>

        <PhotoDragValue
          label="Opacity"
          value={selected?.opacity ?? 100}
          min={0}
          max={100}
          suffix="%"
          defaultValue={100}
          disabled={!selected}
          onChange={(v) => selected && onPreviewOpacity(selected.id, v)}
          onCommit={onCommitOpacity}
        />
      </div>

      {/* Inset Rounded Modern Layer Stack */}
      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto photo-scroll p-2 space-y-1">
        {visibleRows.length === 0 ? (
          <div className="px-5 py-10 text-center text-[12px] text-[#7a7a86]">
            No layers yet. Place an image or add a fill layer below.
          </div>
        ) : (
          visibleRows.map((layer) => {
            const realIndex = doc.layers.findIndex((l) => l.id === layer.id);
            const isSelected = doc.selectedLayerId === layer.id;
            const depth = depthOf(layer);
            const layerEffectsStack = getLayerEffectStack(layer);
            const subtitle =
              layer.kind === 'adjustment'
                ? layerEffectsStack.length === 0
                  ? 'Empty · Add effects above'
                  : `${layerEffectsStack.length} effect${layerEffectsStack.length > 1 ? 's' : ''} · Affects layers below`
                : layer.kind === 'text' && layer.textData
                  ? `${layer.textData.fontFamily} · ${Math.round(layer.textData.fontSize)} px`
                  : layer.kind === 'shape' && layer.shapeData
                    ? `Vector ${layer.shapeData.shapeKind}`
                    : layer.kind === 'gradient' && layer.gradientData
                      ? `${layer.gradientData.gradientKind === 'radial' ? 'Radial' : 'Linear'} · ${Math.round(layer.gradientData.angle)}°`
                      : layer.kind === 'image' && layer.naturalWidth && layer.naturalHeight
                        ? `${layer.naturalWidth.toLocaleString()} × ${layer.naturalHeight.toLocaleString()} px`
                        : layer.kind === 'group'
                          ? 'Folder'
                          : null;

            const activeFxList: Array<{ key: keyof PhotoLayerEffects; label: string; enabled: boolean }> = [];
            if (layer.effects?.dropShadow) activeFxList.push({ key: 'dropShadow', label: 'Drop Shadow', enabled: layer.effects.dropShadow.enabled });
            if (layer.effects?.outerGlow) activeFxList.push({ key: 'outerGlow', label: 'Outer Glow', enabled: layer.effects.outerGlow.enabled });
            if (layer.effects?.stroke) activeFxList.push({ key: 'stroke', label: 'Stroke', enabled: layer.effects.stroke.enabled });

            const showTopLine = dragId !== null && dropSlot === realIndex;
            const showBottomLine =
              dragId !== null &&
              realIndex === doc.layers.length - 1 &&
              dropSlot === doc.layers.length;

            return (
              <React.Fragment key={layer.id}>
              <div
                data-layer-index={realIndex}
                onPointerDown={(e) => {
                  if (e.button !== 0 || editingId === layer.id) return;
                  if ((e.target as HTMLElement).closest('button, input')) return;
                  pointerDragRef.current = {
                    layerId: layer.id,
                    startY: e.clientY,
                    active: false,
                    slot: null,
                  };
                }}
                onClick={() => {
                  onSelectLayer(layer.id);
                  if (layer.kind === 'adjustment') onFocusEffectsTab();
                }}
                style={{ paddingLeft: 10 + depth * 14 }}
                className={cn(
                  'group relative pr-2.5 py-2 rounded-[9px] flex items-center gap-2.5 cursor-pointer select-none transition-colors',
                  isSelected ? 'bg-[#624e94] text-white' : 'text-[#e6e6ec] hover:bg-white/[0.055]',
                  dragId === layer.id && 'opacity-45 cursor-grabbing',
                  !layer.visible && dragId !== layer.id && 'opacity-50'
                )}
              >
                {showTopLine && (
                  <div className="pointer-events-none absolute -top-[2px] left-1 right-1 h-[2.5px] rounded-full bg-[#baa4eb] z-20" />
                )}
                {showBottomLine && (
                  <div className="pointer-events-none absolute -bottom-[2px] left-1 right-1 h-[2.5px] rounded-full bg-[#baa4eb] z-20" />
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleVisible(layer.id);
                  }}
                  title={layer.visible ? 'Hide layer' : 'Show layer'}
                  className={cn(
                    'w-4 h-4 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors',
                    isSelected ? 'text-white/90 hover:text-white' : 'text-[#9a9aa6] hover:text-white'
                  )}
                >
                  {layer.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 opacity-55" />}
                </button>

                {layer.kind === 'group' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleGroupExpand(layer.id);
                    }}
                    className="w-4 h-4 -ml-1 inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {layer.expanded === false ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                <div className="flex items-center gap-1.5 shrink-0">
                  {renderThumb(layer)}
                  {layer.mask && (
                    <div
                      title="Layer Mask attached"
                      className="w-[26px] h-[26px] rounded-[4px] ring-1 ring-black/45 overflow-hidden shrink-0 flex items-center justify-center bg-[#18181b]"
                    >
                      <div
                        className={cn(
                          'w-3.5 h-3.5',
                          layer.mask.shape === 'ellipse' ? 'rounded-full' : 'rounded-[1.5px]',
                          layer.mask.inverted ? 'bg-[#18181b] border border-white/85' : 'bg-white'
                        )}
                      />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  {editingId === layer.id ? (
                    <input
                      type="text"
                      value={nameDraft}
                      autoFocus
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setNameDraft(e.target.value)}
                      onBlur={() => {
                        if (nameDraft.trim()) onRenameLayer(layer.id, nameDraft.trim());
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="photo-input-field w-full h-[24px] px-2 text-[12.5px]"
                    />
                  ) : (
                    <div
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingId(layer.id);
                        setNameDraft(layer.name);
                      }}
                      className="truncate text-[13px] font-medium leading-snug"
                    >
                      {layer.name}
                    </div>
                  )}
                  {subtitle && (
                    <div
                      className={cn(
                        'truncate text-[11px] leading-tight mt-0.5 photo-tabular',
                        isSelected ? 'text-white/75' : 'text-[#8c8c98]'
                      )}
                    >
                      {subtitle}
                    </div>
                  )}
                </div>

                {activeFxList.length > 0 && (
                  <span
                    title="Layer Effects active"
                    className={cn(
                      'text-[10.5px] italic font-serif px-1 shrink-0',
                      isSelected ? 'text-white/90' : 'text-[#baa4eb]'
                    )}
                  >
                    fx
                  </span>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLock(layer.id);
                  }}
                  title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                  className={cn(
                    'w-5 h-5 inline-flex items-center justify-center shrink-0 cursor-pointer transition-opacity',
                    layer.locked
                      ? 'opacity-90'
                      : 'opacity-0 group-hover:opacity-75 hover:!opacity-100'
                  )}
                >
                  {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* Nested Effects Sub-Rows (both modular effects & layer styles) */}
              {layerEffectsStack.map((ef) => (
                <div
                  key={`${layer.id}-ef-${ef.kind}`}
                  onClick={() => {
                    onSelectLayer(layer.id);
                    onFocusEffectsTab();
                  }}
                  style={{ paddingLeft: 32 + depth * 14 }}
                  className={cn(
                    'pr-3 py-1 rounded-[7px] flex items-center justify-between text-[11px] text-[#9c9ca8] hover:text-white hover:bg-white/[0.04] cursor-pointer',
                    !ef.enabled && 'opacity-45'
                  )}
                >
                  <span className="truncate">
                    <span className="text-[#72727e] mr-1.5">└</span>
                    {EFFECT_LABELS[ef.kind]}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleEffectInStack(layer.id, ef.kind);
                    }}
                    title={ef.enabled ? 'Disable effect' : 'Enable effect'}
                    className="text-[#8e8e9a] hover:text-white cursor-pointer"
                  >
                    {ef.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                </div>
              ))}
              {activeFxList.map((fxItem) => (
                <div
                  key={`${layer.id}-${fxItem.key}`}
                  onClick={() => {
                    onSelectLayer(layer.id);
                    onFocusEffectsTab();
                  }}
                  style={{ paddingLeft: 32 + depth * 14 }}
                  className={cn(
                    'pr-3 py-1 rounded-[7px] flex items-center justify-between text-[11px] text-[#9c9ca8] hover:text-white hover:bg-white/[0.04] cursor-pointer',
                    !fxItem.enabled && 'opacity-45'
                  )}
                >
                  <span className="truncate">
                    <span className="text-[#72727e] mr-1.5">└</span>
                    {fxItem.label}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleEffect(layer.id, fxItem.key);
                    }}
                    title={fxItem.enabled ? `Disable ${fxItem.label}` : `Enable ${fxItem.label}`}
                    className="text-[#8e8e9a] hover:text-white cursor-pointer"
                  >
                    {fxItem.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                </div>
              ))}
              </React.Fragment>
            );
          })
        )}
      </div>

      {/* Rounded Bottom Layers Footer Action Bar */}
      <div className="relative h-[38px] shrink-0 px-2.5 border-t border-white/[0.05] bg-[#222226] flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              onAddEmptyAdjustmentLayer();
              onFocusEffectsTab();
            }}
            title="New Empty Adjustment Layer (affects all layers below)"
            className="h-[28px] w-[30px] rounded-[6px] inline-flex items-center justify-center text-[#c0c0ca] hover:text-white hover:bg-[#34343a] cursor-pointer"
          >
            <AdjustmentLayerIcon className="w-[17px] h-[17px]" />
          </button>

          <button
            type="button"
            disabled={!selected || selected.kind === 'group'}
            onClick={() => {
              if (!selected) return;
              onFocusEffectsTab();
            }}
            title="Open Effects for Selected Layer"
            className={cn(
              'h-[28px] w-[30px] rounded-[6px] inline-flex items-center justify-center text-[13px] italic font-serif font-semibold hover:bg-[#34343a] disabled:opacity-25 disabled:pointer-events-none cursor-pointer',
              (selected && (hasActiveEffects(selected) || getLayerEffectStack(selected).length > 0))
                ? 'text-[#baa4eb]'
                : 'text-[#c0c0ca] hover:text-white'
            )}
          >
            fx
          </button>

          <button
            type="button"
            disabled={!selected || !isTransformableLayer(selected)}
            onClick={() => selected && onToggleMask(selected.id)}
            title="Add or Remove Layer Mask"
            className="h-[28px] w-[30px] rounded-[6px] inline-flex items-center justify-center text-[#c0c0ca] hover:text-white hover:bg-[#34343a] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
          >
            <LayerMaskIcon className="w-[17px] h-[17px]" />
          </button>

          <button
            type="button"
            onClick={onAddGroup}
            title="New Group Folder"
            className="h-[28px] w-[30px] rounded-[6px] inline-flex items-center justify-center text-[#c0c0ca] hover:text-white hover:bg-[#34343a] cursor-pointer"
          >
            <FolderPlus className="w-[17px] h-[17px]" />
          </button>

          <button
            type="button"
            onClick={onAddSolidLayer}
            title="New Color Fill Layer"
            className="h-[28px] w-[30px] rounded-[6px] inline-flex items-center justify-center text-[#c0c0ca] hover:text-white hover:bg-[#34343a] cursor-pointer"
          >
            <Plus className="w-[17px] h-[17px]" />
          </button>

          <button
            type="button"
            onClick={onPlaceImage}
            title="Place Image as Layer"
            className="h-[28px] w-[30px] rounded-[6px] inline-flex items-center justify-center text-[#c0c0ca] hover:text-white hover:bg-[#34343a] cursor-pointer"
          >
            <ImagePlus className="w-[17px] h-[17px]" />
          </button>

          <button
            type="button"
            disabled={!selected}
            onClick={() => selected && onDuplicateLayer(selected.id)}
            title="Duplicate Layer"
            className="h-[28px] w-[30px] rounded-[6px] inline-flex items-center justify-center text-[#c0c0ca] hover:text-white hover:bg-[#34343a] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          disabled={!selected}
          onClick={() => selected && onDeleteLayer(selected.id)}
          title="Delete Layer"
          className="h-[28px] w-[30px] rounded-[6px] inline-flex items-center justify-center text-[#9898a2] hover:text-rose-400 hover:bg-[#34343a] disabled:opacity-25 disabled:pointer-events-none cursor-pointer"
        >
          <Trash2 className="w-[17px] h-[17px]" />
        </button>
      </div>
    </div>
  );
};
