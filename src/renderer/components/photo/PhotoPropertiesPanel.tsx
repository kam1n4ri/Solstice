import React, { useState } from 'react';
import { ChevronDown, Link2, Maximize2, RotateCcw, Unlink2 } from 'lucide-react';
import {
  PhotoDocument,
  PhotoGradientData,
  PhotoLayerMask,
  PhotoLayerTransform,
  PhotoShapeData,
  PhotoTextStyle,
} from '@shared/types/photo';
import { PhotoScrubInput } from './PhotoScrubInput';
import { PhotoDropdown } from './PhotoControls';
import { PhotoDragValue } from './PhotoDragValue';
import { FlipHorizontalIcon, FlipVerticalIcon } from './PhotoToolIcons';
import { PhotoLayerStyleSections } from './PhotoLayerStyleSections';
import { PhotoFontOption } from './state/usePhotoFonts';
import { getSelectedLayer, isTransformableLayer } from './state/photoLayerOps';

interface PhotoPropertiesPanelProps {
  doc: PhotoDocument;
  fonts: PhotoFontOption[];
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
  onStartEditText: (layerId: string) => void;
  onStartPaintMask: () => void;
}

const MASK_SHAPE_OPTIONS: Array<{ value: PhotoLayerMask['shape']; label: string }> = [
  { value: 'painted', label: 'Painted Mask' },
  { value: 'rect', label: 'Rectangle Reveal' },
  { value: 'ellipse', label: 'Ellipse Vignette' },
  { value: 'linear-gradient', label: 'Linear Fade' },
  { value: 'full', label: 'Full Mask' },
];

export const PhotoPropertiesPanel: React.FC<PhotoPropertiesPanelProps> = ({
  doc,
  fonts,
  onPreviewTransform,
  onCommitTransform,
  onFlipLayer,
  onFitLayerToCanvas,
  onResetLayerTransform,
  onUpdateMask,
  onChangeDocBackground,
  onUpdateText,
  onUpdateShape,
  onUpdateGradient,
  onStartEditText,
  onStartPaintMask,
}) => {
  const [lockAspect, setLockAspect] = useState(true);
  const layer = getSelectedLayer(doc);
  const canTransform = Boolean(layer && isTransformableLayer(layer) && !layer.locked);
  const t = layer?.transform;

  const updateWidth = (w: number, commit = false) => {
    if (!layer || !t) return;
    const safeW = Math.max(8, Math.round(w));
    const ratio = t.height / Math.max(1, t.width);
    const nextPatch: Partial<PhotoLayerTransform> = lockAspect
      ? { width: safeW, height: Math.max(8, Math.round(safeW * ratio)) }
      : { width: safeW };
    onPreviewTransform(layer.id, nextPatch);
    if (commit) onCommitTransform('Resize Layer');
  };

  const updateHeight = (h: number, commit = false) => {
    if (!layer || !t) return;
    const safeH = Math.max(8, Math.round(h));
    const ratio = t.width / Math.max(1, t.height);
    const nextPatch: Partial<PhotoLayerTransform> = lockAspect
      ? { height: safeH, width: Math.max(8, Math.round(safeH * ratio)) }
      : { height: safeH };
    onPreviewTransform(layer.id, nextPatch);
    if (commit) onCommitTransform('Resize Layer');
  };

  const layerTypeLabel = !layer
    ? 'Canvas Document'
    : layer.kind === 'image'
      ? 'Pixel Image Layer'
      : layer.kind === 'text'
        ? 'Type Layer'
        : layer.kind === 'shape'
          ? 'Vector Shape Layer'
          : layer.kind === 'gradient'
            ? 'Gradient Layer'
            : layer.kind === 'solid'
              ? 'Color Fill Layer'
              : layer.kind === 'adjustment'
                ? 'Adjustment Layer'
                : 'Layer Group';

  return (
    <div className="divide-y divide-white/[0.06] text-[12px]">
      {/* Selected Layer Header (Ref #1 exact look) */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
        <span className="font-medium text-[#f0f0f3] truncate">{layerTypeLabel}</span>
        {layer?.naturalWidth && layer?.naturalHeight && (
          <span className="photo-tabular text-[11px] text-[#7f7f8a] shrink-0">
            {layer.naturalWidth} × {layer.naturalHeight}
          </span>
        )}
      </div>

      {/* Type / Shape / Gradient controls immediately accessible at top when selected */}
      {layer && (layer.kind === 'text' || layer.kind === 'shape' || layer.kind === 'gradient') && (
        <PhotoLayerStyleSections
          layer={layer}
          fonts={fonts}
          onUpdateText={(patch, commit) => onUpdateText(layer.id, patch, commit)}
          onUpdateShape={(patch, commit) => onUpdateShape(layer.id, patch, commit)}
          onUpdateGradient={(patch, commit) => onUpdateGradient(layer.id, patch, commit)}
          onStartEditText={() => onStartEditText(layer.id)}
        />
      )}

      {/* Transform Section (Ref #1 clean spacious rhythm, units outside fields) */}
      <div className="px-3.5 py-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#a4a4ae]">
            <ChevronDown className="w-3.5 h-3.5 text-[#7f7f8a]" />
            <span>Transform</span>
          </span>
          {canTransform && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onFitLayerToCanvas}
                title="Fit Layer to Canvas"
                className="h-[22px] px-2 rounded-[5px] inline-flex items-center gap-1 text-[11px] text-[#9e9ea8] hover:text-white hover:bg-white/[0.07] cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Fit</span>
              </button>
              <button
                type="button"
                onClick={onResetLayerTransform}
                title="Reset Layer to Original 1:1 Pixels"
                className="h-[22px] w-[22px] rounded-[5px] inline-flex items-center justify-center text-[#9e9ea8] hover:text-white hover:bg-white/[0.07] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-1">
          <PhotoScrubInput
            label="W"
            value={t?.width ?? doc.width}
            min={8}
            max={32000}
            suffix="px"
            disabled={!canTransform}
            onChange={(v) => updateWidth(v)}
            onCommit={(v) => updateWidth(v, true)}
            inputWidthClass="w-[66px]"
          />

          <button
            type="button"
            disabled={!canTransform}
            onClick={() => setLockAspect((v) => !v)}
            title={lockAspect ? 'Aspect ratio locked' : 'Aspect ratio unlocked'}
            className={`w-[22px] h-[22px] rounded-[5px] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 ${
              lockAspect
                ? 'text-[#baa4eb] bg-[#8f74c9]/20'
                : 'text-[#7f7f8a] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {lockAspect ? <Link2 className="w-3.5 h-3.5" /> : <Unlink2 className="w-3.5 h-3.5" />}
          </button>

          <PhotoScrubInput
            label="H"
            value={t?.height ?? doc.height}
            min={8}
            max={32000}
            suffix="px"
            disabled={!canTransform}
            onChange={(v) => updateHeight(v)}
            onCommit={(v) => updateHeight(v, true)}
            inputWidthClass="w-[66px]"
          />
        </div>

        <div className="flex items-center justify-between gap-1">
          <PhotoScrubInput
            label="X"
            value={t?.x ?? 0}
            suffix="px"
            disabled={!canTransform}
            onChange={(v) => layer && onPreviewTransform(layer.id, { x: Math.round(v) })}
            onCommit={() => onCommitTransform('Move Layer')}
            inputWidthClass="w-[66px]"
          />
          <span className="w-[22px]" />
          <PhotoScrubInput
            label="Y"
            value={t?.y ?? 0}
            suffix="px"
            disabled={!canTransform}
            onChange={(v) => layer && onPreviewTransform(layer.id, { y: Math.round(v) })}
            onCommit={() => onCommitTransform('Move Layer')}
            inputWidthClass="w-[66px]"
          />
        </div>

        <div className="flex items-center justify-between pt-0.5">
          <PhotoScrubInput
            label="∠"
            value={t?.rotation ?? 0}
            min={-360}
            max={360}
            step={0.5}
            decimals={1}
            suffix="°"
            disabled={!canTransform}
            onChange={(v) => layer && onPreviewTransform(layer.id, { rotation: v })}
            onCommit={() => onCommitTransform('Rotate Layer')}
            inputWidthClass="w-[66px]"
          />

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={!canTransform}
              onClick={() => onFlipLayer('x')}
              title="Flip Horizontal"
              className={`h-[26px] w-[28px] rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 ${
                t?.flipX
                  ? 'bg-[#8f74c9]/25 text-[#baa4eb]'
                  : 'photo-pill-control text-[#a4a4ae] hover:text-white'
              }`}
            >
              <FlipHorizontalIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!canTransform}
              onClick={() => onFlipLayer('y')}
              title="Flip Vertical"
              className={`h-[26px] w-[28px] rounded-[6px] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 ${
                t?.flipY
                  ? 'bg-[#8f74c9]/25 text-[#baa4eb]'
                  : 'photo-pill-control text-[#a4a4ae] hover:text-white'
              }`}
            >
              <FlipVerticalIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Layer Mask Section */}
      {layer?.mask && (
        <div className="px-3.5 py-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[#a4a4ae]">Layer Mask</span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onStartPaintMask}
                className="text-[11px] text-[#baa4eb] hover:text-white cursor-pointer"
              >
                Paint Mask
              </button>
              <button
                type="button"
                onClick={() => onUpdateMask(layer.id, null, true)}
                className="text-[11px] text-[#8f8f99] hover:text-rose-400 cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <PhotoDropdown
              value={layer.mask.shape}
              options={MASK_SHAPE_OPTIONS}
              onChange={(shape) =>
                onUpdateMask(layer.id, { ...layer.mask!, shape }, true)
              }
              className="flex-1"
              menuWidthClass="w-[168px]"
            />

            <button
              type="button"
              onClick={() =>
                onUpdateMask(layer.id, { ...layer.mask!, inverted: !layer.mask!.inverted }, true)
              }
              className={`h-[26px] px-2.5 rounded-[7px] text-[11.5px] cursor-pointer transition-colors ${
                layer.mask.inverted
                  ? 'bg-[#6e58a6] text-white font-medium'
                  : 'photo-pill-control text-[#c8c8d0]'
              }`}
            >
              Invert
            </button>
          </div>

          <PhotoDragValue
            label="Feather"
            value={layer.mask.feather}
            min={0}
            max={100}
            suffix=" px"
            defaultValue={8}
            onChange={(v) => onUpdateMask(layer.id, { ...layer.mask!, feather: v }, false)}
            onCommit={() => onCommitTransform('Edit Mask Feather')}
          />
        </div>
      )}

      {/* Document & Backdrop */}
      <div className="px-3.5 py-3 space-y-2.5">
        <div className="flex items-center justify-between text-[11.5px]">
          <span className="font-medium text-[#a4a4ae]">Canvas Backdrop</span>
          <span className="photo-tabular text-[11px] text-[#7a7a85]">
            {doc.width} × {doc.height} px
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[7px] bg-[#1c1c1f]">
          {(['transparent', 'white', 'black'] as const).map((bg) => (
            <button
              key={bg}
              type="button"
              onClick={() => onChangeDocBackground(bg)}
              className={`h-[26px] rounded-[6px] text-[12px] capitalize transition-colors cursor-pointer ${
                doc.background === bg
                  ? 'bg-[#36363d] text-white font-medium'
                  : 'text-[#9696a2] hover:text-[#ececf0]'
              }`}
            >
              {bg}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
