import {
  PhotoActiveEffectEntry,
  PhotoAdjustmentKind,
  PhotoAdjustmentParams,
  PhotoDocument,
  PhotoLayer,
  PhotoLayerEffects,
} from '@shared/types/photo';
import { createDefaultAdjustments, createDefaultEffects } from './photoDefaults';
import { hasNonDefaultAdjustments, updateLayerById } from './photoLayerOps';

export type PhotoStyleEffectKind = keyof PhotoLayerEffects;

export interface EffectCatalogItem {
  id: PhotoAdjustmentKind | PhotoStyleEffectKind;
  category: 'Light & Tone' | 'Color' | 'Blur & Detail' | 'Layer Styles';
  label: string;
  isLayerStyle?: boolean;
}

export const EFFECT_CATALOG: EffectCatalogItem[] = [
  { id: 'exposure', category: 'Light & Tone', label: 'Exposure & Light' },
  { id: 'levels', category: 'Light & Tone', label: 'Levels' },
  { id: 'curves', category: 'Light & Tone', label: 'Tone Curves' },
  { id: 'hsl', category: 'Color', label: 'Hue & Saturation' },
  { id: 'color-balance', category: 'Color', label: 'Color Balance' },
  { id: 'bw', category: 'Color', label: 'Black & White' },
  { id: 'blur', category: 'Blur & Detail', label: 'Gaussian Blur' },
  { id: 'sharpen', category: 'Blur & Detail', label: 'Sharpen' },
  { id: 'vignette', category: 'Blur & Detail', label: 'Vignette' },
  { id: 'dropShadow', category: 'Layer Styles', label: 'Drop Shadow', isLayerStyle: true },
  { id: 'outerGlow', category: 'Layer Styles', label: 'Outer Glow', isLayerStyle: true },
  { id: 'stroke', category: 'Layer Styles', label: 'Stroke', isLayerStyle: true },
];

export const EFFECT_LABELS: Record<PhotoAdjustmentKind | PhotoStyleEffectKind, string> = {
  exposure: 'Exposure & Light',
  levels: 'Levels',
  curves: 'Tone Curves',
  hsl: 'Hue & Saturation',
  'color-balance': 'Color Balance',
  bw: 'Black & White',
  blur: 'Gaussian Blur',
  sharpen: 'Sharpen',
  vignette: 'Vignette',
  dropShadow: 'Drop Shadow',
  outerGlow: 'Outer Glow',
  stroke: 'Stroke',
};

export interface EffectPreset {
  id: string;
  label: string;
  effects: PhotoAdjustmentKind[];
  patch: Partial<PhotoAdjustmentParams>;
}

export const EFFECT_PRESETS: EffectPreset[] = [
  {
    id: 'warm-film',
    label: 'Warm Film',
    effects: ['exposure', 'color-balance', 'vignette'],
    patch: { contrast: 14, shadows: 12, temperature: 18, tint: 4, vignette: 24 },
  },
  {
    id: 'crisp-bw',
    label: 'Crisp B&W',
    effects: ['bw', 'exposure'],
    patch: { blackAndWhite: true, contrast: 26, highlights: 8, shadows: -8 },
  },
  {
    id: 'vivid-pop',
    label: 'Vivid Pop',
    effects: ['exposure', 'hsl', 'sharpen'],
    patch: { contrast: 12, vibrance: 28, saturation: 10, sharpen: 22 },
  },
  {
    id: 'soft-dream',
    label: 'Soft Dream',
    effects: ['blur', 'exposure', 'vignette'],
    patch: { blur: 2.5, exposure: 0.25, highlights: 14, vignette: 18 },
  },
];

function copyKindParams(
  kind: PhotoAdjustmentKind,
  src: PhotoAdjustmentParams,
  dst: PhotoAdjustmentParams
): void {
  if (kind === 'exposure') {
    dst.exposure = src.exposure;
    dst.brightness = src.brightness;
    dst.contrast = src.contrast;
    dst.highlights = src.highlights;
    dst.shadows = src.shadows;
  } else if (kind === 'levels') {
    dst.levelsBlack = src.levelsBlack;
    dst.levelsGamma = src.levelsGamma;
    dst.levelsWhite = src.levelsWhite;
  } else if (kind === 'curves') {
    dst.curves = src.curves;
  } else if (kind === 'hsl') {
    dst.hue = src.hue;
    dst.saturation = src.saturation;
    dst.vibrance = src.vibrance;
  } else if (kind === 'color-balance') {
    dst.temperature = src.temperature;
    dst.tint = src.tint;
  } else if (kind === 'bw') {
    dst.blackAndWhite = src.blackAndWhite;
  } else if (kind === 'blur') {
    dst.blur = src.blur;
  } else if (kind === 'sharpen') {
    dst.sharpen = src.sharpen;
  } else if (kind === 'vignette') {
    dst.vignette = src.vignette;
  }
}

/**
 * Computes the effective GPU adjustment params for a layer by merging only enabled effects
 * from its modular `effectStack` (with seamless fallback for older saved `.solphoto` files).
 */
export function getEffectiveGpuAdjustments(layer: PhotoLayer): PhotoAdjustmentParams | null {
  if (!layer.adjustments) return null;
  if (layer.effectStack !== undefined) {
    const enabled = layer.effectStack.filter((e) => e.enabled);
    if (enabled.length === 0) return null;
    const out = createDefaultAdjustments();
    for (const entry of enabled) {
      copyKindParams(entry.kind, layer.adjustments, out);
    }
    return hasNonDefaultAdjustments(out) ? out : null;
  }
  return hasNonDefaultAdjustments(layer.adjustments) ? layer.adjustments : null;
}

export function getLayerEffectStack(layer: PhotoLayer): PhotoActiveEffectEntry[] {
  if (layer.effectStack !== undefined) return layer.effectStack;
  if (layer.kind === 'adjustment' && layer.adjustmentKind) {
    return [{ kind: layer.adjustmentKind, enabled: true }];
  }
  return [];
}

export function addEffectToLayer(
  doc: PhotoDocument,
  layerId: string,
  kind: PhotoAdjustmentKind
): PhotoDocument {
  return updateLayerById(doc, layerId, (l) => {
    const stack = [...getLayerEffectStack(l)];
    const existing = stack.find((e) => e.kind === kind);
    const nextStack = existing
      ? stack.map((e) => (e.kind === kind ? { ...e, enabled: true } : e))
      : [...stack, { kind, enabled: true }];
    const baseAdj = l.adjustments ? { ...l.adjustments } : createDefaultAdjustments();
    // Apply sensible starting value for effects that are immediately visible on add
    if (!existing) {
      if (kind === 'bw') baseAdj.blackAndWhite = true;
      else if (kind === 'blur' && baseAdj.blur === 0) baseAdj.blur = 4;
      else if (kind === 'vignette' && baseAdj.vignette === 0) baseAdj.vignette = 30;
      else if (kind === 'sharpen' && baseAdj.sharpen === 0) baseAdj.sharpen = 25;
    }
    return { ...l, effectStack: nextStack, adjustments: baseAdj };
  });
}

export function toggleEffectInStack(
  doc: PhotoDocument,
  layerId: string,
  kind: PhotoAdjustmentKind
): PhotoDocument {
  return updateLayerById(doc, layerId, (l) => {
    const nextStack = getLayerEffectStack(l).map((e) =>
      e.kind === kind ? { ...e, enabled: !e.enabled } : e
    );
    return { ...l, effectStack: nextStack };
  });
}

export function resetEffectInStack(
  doc: PhotoDocument,
  layerId: string,
  kind: PhotoAdjustmentKind
): PhotoDocument {
  return updateLayerById(doc, layerId, (l) => {
    const baseAdj = l.adjustments ? { ...l.adjustments } : createDefaultAdjustments();
    const def = createDefaultAdjustments();
    copyKindParams(kind, def, baseAdj);
    return { ...l, adjustments: baseAdj };
  });
}

export function removeEffectFromLayer(
  doc: PhotoDocument,
  layerId: string,
  kind: PhotoAdjustmentKind
): PhotoDocument {
  return updateLayerById(doc, layerId, (l) => {
    const nextStack = getLayerEffectStack(l).filter((e) => e.kind !== kind);
    const baseAdj = l.adjustments ? { ...l.adjustments } : createDefaultAdjustments();
    copyKindParams(kind, createDefaultAdjustments(), baseAdj);
    return { ...l, effectStack: nextStack, adjustments: baseAdj };
  });
}

export function addStyleEffectToLayer(
  doc: PhotoDocument,
  layerId: string,
  styleKey: PhotoStyleEffectKind
): PhotoDocument {
  return updateLayerById(doc, layerId, (l) => {
    const defaults = createDefaultEffects();
    const prev = l.effects || {};
    if (styleKey === 'dropShadow') {
      return { ...l, effects: { ...prev, dropShadow: { ...(prev.dropShadow || defaults.dropShadow!), enabled: true } } };
    }
    if (styleKey === 'outerGlow') {
      return { ...l, effects: { ...prev, outerGlow: { ...(prev.outerGlow || defaults.outerGlow!), enabled: true } } };
    }
    return { ...l, effects: { ...prev, stroke: { ...(prev.stroke || defaults.stroke!), enabled: true } } };
  });
}

export function removeStyleEffectFromLayer(
  doc: PhotoDocument,
  layerId: string,
  styleKey: PhotoStyleEffectKind
): PhotoDocument {
  return updateLayerById(doc, layerId, (l) => {
    if (!l.effects) return l;
    const next: PhotoLayerEffects = { ...l.effects };
    delete next[styleKey];
    return { ...l, effects: next };
  });
}

export function applyPresetToLayer(
  doc: PhotoDocument,
  layerId: string,
  presetId: string
): PhotoDocument {
  const preset = EFFECT_PRESETS.find((p) => p.id === presetId);
  if (!preset) return doc;
  return updateLayerById(doc, layerId, (l) => {
    const stack = [...getLayerEffectStack(l)];
    for (const kind of preset.effects) {
      if (!stack.some((e) => e.kind === kind)) {
        stack.push({ kind, enabled: true });
      } else {
        const idx = stack.findIndex((e) => e.kind === kind);
        stack[idx] = { ...stack[idx], enabled: true };
      }
    }
    const baseAdj = l.adjustments ? { ...l.adjustments } : createDefaultAdjustments();
    return { ...l, effectStack: stack, adjustments: { ...baseAdj, ...preset.patch } };
  });
}
