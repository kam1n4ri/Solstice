import React from 'react';
import {
  PhotoAdjustmentKind,
  PhotoAdjustmentParams,
  PhotoLayerEffects,
} from '@shared/types/photo';
import { PhotoHistogramData } from './engine/PhotoGpuRenderer';
import { PhotoHistogram } from './PhotoHistogram';
import { PhotoCurvesEditor } from './PhotoCurvesEditor';
import { PhotoCheckbox } from './PhotoControls';
import { PhotoDragValue } from './PhotoDragValue';
import { PhotoColorSwatch } from './PhotoColorSwatch';
import { PhotoStyleEffectKind } from './state/photoEffectOps';
import { createDefaultEffects } from './state/photoDefaults';

interface AdjustmentCardBodyProps {
  kind: PhotoAdjustmentKind;
  adj: PhotoAdjustmentParams;
  histogram: PhotoHistogramData | null;
  onPreviewAdjustment: (patch: Partial<PhotoAdjustmentParams>) => void;
  onCommitAdjustment: (label: string) => void;
}

export const AdjustmentEffectBody: React.FC<AdjustmentCardBodyProps> = ({
  kind,
  adj,
  histogram,
  onPreviewAdjustment,
  onCommitAdjustment,
}) => {
  if (kind === 'exposure') {
    return (
      <div className="space-y-1.5">
        <PhotoDragValue label="Exposure" value={adj.exposure} min={-3} max={3} step={0.05} decimals={2} suffix=" EV" bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ exposure: v })} onCommit={() => onCommitAdjustment('Adjust Exposure')} />
        <PhotoDragValue label="Brightness" value={adj.brightness} min={-100} max={100} bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ brightness: v })} onCommit={() => onCommitAdjustment('Adjust Brightness')} />
        <PhotoDragValue label="Contrast" value={adj.contrast} min={-100} max={100} bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ contrast: v })} onCommit={() => onCommitAdjustment('Adjust Contrast')} />
        <PhotoDragValue label="Highlights" value={adj.highlights} min={-100} max={100} bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ highlights: v })} onCommit={() => onCommitAdjustment('Adjust Highlights')} />
        <PhotoDragValue label="Shadows" value={adj.shadows} min={-100} max={100} bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ shadows: v })} onCommit={() => onCommitAdjustment('Adjust Shadows')} />
      </div>
    );
  }
  if (kind === 'levels') {
    return (
      <div className="space-y-1.5">
        <PhotoHistogram data={histogram} />
        <PhotoDragValue label="Black" value={adj.levelsBlack} min={0} max={240} defaultValue={0} onChange={(v) => onPreviewAdjustment({ levelsBlack: Math.min(v, adj.levelsWhite - 5) })} onCommit={() => onCommitAdjustment('Adjust Levels')} />
        <PhotoDragValue label="Gamma" value={adj.levelsGamma} min={0.2} max={3.0} step={0.02} decimals={2} defaultValue={1.0} onChange={(v) => onPreviewAdjustment({ levelsGamma: v })} onCommit={() => onCommitAdjustment('Adjust Levels')} />
        <PhotoDragValue label="White" value={adj.levelsWhite} min={15} max={255} defaultValue={255} onChange={(v) => onPreviewAdjustment({ levelsWhite: Math.max(v, adj.levelsBlack + 5) })} onCommit={() => onCommitAdjustment('Adjust Levels')} />
      </div>
    );
  }
  if (kind === 'curves') {
    return (
      <PhotoCurvesEditor
        curves={adj.curves}
        onChange={(curves) => onPreviewAdjustment({ curves })}
        onCommit={() => onCommitAdjustment('Edit Tone Curves')}
      />
    );
  }
  if (kind === 'hsl') {
    return (
      <div className="space-y-1.5">
        <PhotoDragValue label="Hue" value={adj.hue} min={-180} max={180} suffix="°" bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ hue: v })} onCommit={() => onCommitAdjustment('Adjust Hue')} />
        <PhotoDragValue label="Saturation" value={adj.saturation} min={-100} max={100} bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ saturation: v })} onCommit={() => onCommitAdjustment('Adjust Saturation')} />
        <PhotoDragValue label="Vibrance" value={adj.vibrance} min={-100} max={100} bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ vibrance: v })} onCommit={() => onCommitAdjustment('Adjust Vibrance')} />
      </div>
    );
  }
  if (kind === 'color-balance') {
    return (
      <div className="space-y-1.5">
        <PhotoDragValue label="Temperature" value={adj.temperature} min={-100} max={100} bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ temperature: v })} onCommit={() => onCommitAdjustment('Adjust Temperature')} />
        <PhotoDragValue label="Tint" value={adj.tint} min={-100} max={100} bipolar defaultValue={0} onChange={(v) => onPreviewAdjustment({ tint: v })} onCommit={() => onCommitAdjustment('Adjust Tint')} />
      </div>
    );
  }
  if (kind === 'bw') {
    return (
      <PhotoCheckbox
        checked={adj.blackAndWhite}
        label="Enable Monochrome"
        onChange={(checked) => {
          onPreviewAdjustment({ blackAndWhite: checked });
          onCommitAdjustment('Toggle Black & White');
        }}
      />
    );
  }
  if (kind === 'blur') {
    return (
      <PhotoDragValue label="Radius" value={adj.blur} min={0} max={40} step={0.5} decimals={1} suffix=" px" defaultValue={4} onChange={(v) => onPreviewAdjustment({ blur: v })} onCommit={() => onCommitAdjustment('Adjust Gaussian Blur')} />
    );
  }
  if (kind === 'sharpen') {
    return (
      <PhotoDragValue label="Amount" value={adj.sharpen} min={0} max={100} defaultValue={25} onChange={(v) => onPreviewAdjustment({ sharpen: v })} onCommit={() => onCommitAdjustment('Adjust Sharpen')} />
    );
  }
  return (
    <PhotoDragValue label="Strength" value={adj.vignette} min={0} max={100} suffix="%" defaultValue={30} onChange={(v) => onPreviewAdjustment({ vignette: v })} onCommit={() => onCommitAdjustment('Adjust Vignette')} />
  );
};

interface StyleEffectBodyProps {
  styleKey: PhotoStyleEffectKind;
  effects: PhotoLayerEffects;
  onUpdateEffects: (effects: PhotoLayerEffects, commit?: boolean) => void;
}

export const StyleEffectBody: React.FC<StyleEffectBodyProps> = ({
  styleKey,
  effects,
  onUpdateEffects,
}) => {
  const defaults = createDefaultEffects();
  const patchFx = (next: Partial<PhotoLayerEffects>, commit = false) =>
    onUpdateEffects({ ...effects, ...next }, commit);

  if (styleKey === 'dropShadow') {
    const drop = effects.dropShadow || defaults.dropShadow!;
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between pb-0.5">
          <span className="text-[11.5px] text-[#9898a2]">Color</span>
          <PhotoColorSwatch
            value={drop.color}
            onChange={(color, commit) => patchFx({ dropShadow: { ...drop, color } }, commit)}
            title="Drop Shadow Color"
          />
        </div>
        <PhotoDragValue label="Blur" value={drop.blur} min={0} max={100} suffix=" px" defaultValue={18} onChange={(blur) => patchFx({ dropShadow: { ...drop, blur } })} onCommit={() => onUpdateEffects(effects, true)} />
        <PhotoDragValue label="Offset X" value={drop.offsetX} min={-120} max={120} suffix=" px" bipolar defaultValue={0} onChange={(offsetX) => patchFx({ dropShadow: { ...drop, offsetX } })} onCommit={() => onUpdateEffects(effects, true)} />
        <PhotoDragValue label="Offset Y" value={drop.offsetY} min={-120} max={120} suffix=" px" bipolar defaultValue={8} onChange={(offsetY) => patchFx({ dropShadow: { ...drop, offsetY } })} onCommit={() => onUpdateEffects(effects, true)} />
        <PhotoDragValue label="Opacity" value={drop.opacity} min={0} max={100} suffix="%" defaultValue={55} onChange={(opacity) => patchFx({ dropShadow: { ...drop, opacity } })} onCommit={() => onUpdateEffects(effects, true)} />
      </div>
    );
  }

  if (styleKey === 'outerGlow') {
    const glow = effects.outerGlow || defaults.outerGlow!;
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between pb-0.5">
          <span className="text-[11.5px] text-[#9898a2]">Color</span>
          <PhotoColorSwatch
            value={glow.color}
            onChange={(color, commit) => patchFx({ outerGlow: { ...glow, color } }, commit)}
            title="Outer Glow Color"
          />
        </div>
        <PhotoDragValue label="Blur" value={glow.blur} min={2} max={120} suffix=" px" defaultValue={28} onChange={(blur) => patchFx({ outerGlow: { ...glow, blur } })} onCommit={() => onUpdateEffects(effects, true)} />
        <PhotoDragValue label="Opacity" value={glow.opacity} min={0} max={100} suffix="%" defaultValue={75} onChange={(opacity) => patchFx({ outerGlow: { ...glow, opacity } })} onCommit={() => onUpdateEffects(effects, true)} />
      </div>
    );
  }

  const stroke = effects.stroke || defaults.stroke!;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between pb-0.5">
        <span className="text-[11.5px] text-[#9898a2]">Color</span>
        <PhotoColorSwatch
          value={stroke.color}
          onChange={(color, commit) => patchFx({ stroke: { ...stroke, color } }, commit)}
          title="Stroke Color"
        />
      </div>
      <PhotoDragValue label="Width" value={stroke.width} min={1} max={60} suffix=" px" defaultValue={4} onChange={(width) => patchFx({ stroke: { ...stroke, width } })} onCommit={() => onUpdateEffects(effects, true)} />
      <PhotoDragValue label="Opacity" value={stroke.opacity} min={0} max={100} suffix="%" defaultValue={100} onChange={(opacity) => patchFx({ stroke: { ...stroke, opacity } })} onCommit={() => onUpdateEffects(effects, true)} />
    </div>
  );
};
