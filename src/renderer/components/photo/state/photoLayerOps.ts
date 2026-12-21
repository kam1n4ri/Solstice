import {
  PhotoAdjustmentKind,
  PhotoAdjustmentParams,
  PhotoDocument,
  PhotoLayer,
  PhotoLayerTransform,
} from '@shared/types/photo';
import { createAdjustmentLayer, createDefaultAdjustments, makeId } from './photoDefaults';

export type AlignAxis = 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom';

export function isTransformableLayer(layer: PhotoLayer | null | undefined): boolean {
  if (!layer) return false;
  return (
    layer.kind === 'image' ||
    layer.kind === 'solid' ||
    layer.kind === 'text' ||
    layer.kind === 'shape' ||
    layer.kind === 'gradient'
  );
}

export function hasActiveEffects(layer: PhotoLayer | null | undefined): boolean {
  const fx = layer?.effects;
  if (!fx) return false;
  return Boolean(fx.dropShadow?.enabled || fx.outerGlow?.enabled || fx.stroke?.enabled);
}

export function hasNonDefaultAdjustments(adj?: PhotoAdjustmentParams): boolean {
  if (!adj) return false;
  const def = createDefaultAdjustments();
  if (
    adj.exposure !== def.exposure ||
    adj.brightness !== def.brightness ||
    adj.contrast !== def.contrast ||
    adj.highlights !== def.highlights ||
    adj.shadows !== def.shadows ||
    adj.levelsBlack !== def.levelsBlack ||
    adj.levelsGamma !== def.levelsGamma ||
    adj.levelsWhite !== def.levelsWhite ||
    adj.temperature !== def.temperature ||
    adj.tint !== def.tint ||
    adj.vibrance !== def.vibrance ||
    adj.saturation !== def.saturation ||
    adj.hue !== def.hue ||
    adj.blackAndWhite !== def.blackAndWhite ||
    adj.blur !== def.blur ||
    adj.sharpen !== def.sharpen ||
    adj.vignette !== def.vignette
  ) {
    return true;
  }
  const curvesDiff = (a: Array<{ x: number; y: number }>, b: Array<{ x: number; y: number }>) =>
    a.length !== b.length || a.some((p, i) => p.x !== b[i].x || p.y !== b[i].y);
  return (
    curvesDiff(adj.curves.master, def.curves.master) ||
    curvesDiff(adj.curves.red, def.curves.red) ||
    curvesDiff(adj.curves.green, def.curves.green) ||
    curvesDiff(adj.curves.blue, def.curves.blue)
  );
}

export function getSelectedLayer(doc: PhotoDocument | null): PhotoLayer | null {
  if (!doc || !doc.selectedLayerId) return null;
  return doc.layers.find((l) => l.id === doc.selectedLayerId) || null;
}

export function updateLayerById(
  doc: PhotoDocument,
  layerId: string,
  updater: (layer: PhotoLayer) => PhotoLayer
): PhotoDocument {
  return {
    ...doc,
    updatedAt: Date.now(),
    layers: doc.layers.map((l) => (l.id === layerId ? updater(l) : l)),
  };
}

export function updateLayerTransform(
  doc: PhotoDocument,
  layerId: string,
  patch: Partial<PhotoLayerTransform>
): PhotoDocument {
  return updateLayerById(doc, layerId, (l) => ({
    ...l,
    transform: { ...l.transform, ...patch },
  }));
}

export function insertLayerAboveSelected(doc: PhotoDocument, newLayer: PhotoLayer): PhotoDocument {
  const idx = doc.selectedLayerId
    ? doc.layers.findIndex((l) => l.id === doc.selectedLayerId)
    : -1;
  const insertAt = idx >= 0 ? idx : 0;
  const targetParent = idx >= 0 ? doc.layers[idx].parentId : null;
  const layerToAdd = newLayer.kind === 'group' ? newLayer : { ...newLayer, parentId: targetParent };
  const nextLayers = [...doc.layers];
  nextLayers.splice(insertAt, 0, layerToAdd);
  return {
    ...doc,
    updatedAt: Date.now(),
    layers: nextLayers,
    selectedLayerId: layerToAdd.id,
  };
}

export function duplicateLayerById(doc: PhotoDocument, layerId: string): PhotoDocument {
  const idx = doc.layers.findIndex((l) => l.id === layerId);
  if (idx < 0) return doc;
  const src = doc.layers[idx];
  const copy: PhotoLayer = {
    ...structuredClone(src),
    id: makeId(src.kind === 'adjustment' ? 'adj' : 'layer'),
    name: `${src.name} copy`,
    transform: {
      ...src.transform,
      x: isTransformableLayer(src) ? src.transform.x + 16 : src.transform.x,
      y: isTransformableLayer(src) ? src.transform.y + 16 : src.transform.y,
    },
  };
  const next = [...doc.layers];
  next.splice(idx, 0, copy);
  return { ...doc, updatedAt: Date.now(), layers: next, selectedLayerId: copy.id };
}

export function deleteLayerById(doc: PhotoDocument, layerId: string): PhotoDocument {
  const removedIds = new Set<string>([layerId]);
  // Also collect descendants if deleting a group folder
  let added = true;
  while (added) {
    added = false;
    for (const l of doc.layers) {
      if (l.parentId && removedIds.has(l.parentId) && !removedIds.has(l.id)) {
        removedIds.add(l.id);
        added = true;
      }
    }
  }
  const nextLayers = doc.layers.filter((l) => !removedIds.has(l.id));
  const nextSelected =
    doc.selectedLayerId && !removedIds.has(doc.selectedLayerId)
      ? doc.selectedLayerId
      : nextLayers[0]?.id ?? null;
  return { ...doc, updatedAt: Date.now(), layers: nextLayers, selectedLayerId: nextSelected };
}

export function reorderLayer(
  doc: PhotoDocument,
  sourceId: string,
  targetIndex: number,
  newParentId?: string | null
): PhotoDocument {
  const fromIdx = doc.layers.findIndex((l) => l.id === sourceId);
  if (fromIdx < 0) return doc;
  const next = [...doc.layers];
  const [moved] = next.splice(fromIdx, 1);
  const clamped = Math.max(0, Math.min(next.length, targetIndex > fromIdx ? targetIndex - 1 : targetIndex));
  const updatedMoved: PhotoLayer =
    newParentId !== undefined && newParentId !== moved.id
      ? { ...moved, parentId: newParentId }
      : moved;
  next.splice(clamped, 0, updatedMoved);
  return { ...doc, updatedAt: Date.now(), layers: next };
}

export function alignLayerToCanvas(
  doc: PhotoDocument,
  layerId: string,
  axis: AlignAxis
): PhotoDocument {
  return updateLayerById(doc, layerId, (l) => {
    if (!isTransformableLayer(l)) return l;
    const t = { ...l.transform };
    if (axis === 'left') t.x = 0;
    else if (axis === 'center-x') t.x = Math.round((doc.width - t.width) * 0.5);
    else if (axis === 'right') t.x = Math.round(doc.width - t.width);
    else if (axis === 'top') t.y = 0;
    else if (axis === 'center-y') t.y = Math.round((doc.height - t.height) * 0.5);
    else if (axis === 'bottom') t.y = Math.round(doc.height - t.height);
    return { ...l, transform: t };
  });
}

export function applyCropToDocument(
  doc: PhotoDocument,
  crop: { x: number; y: number; width: number; height: number; straightenDeg: number }
): PhotoDocument {
  const newW = Math.max(8, Math.round(crop.width));
  const newH = Math.max(8, Math.round(crop.height));
  const cx = crop.x + crop.width * 0.5;
  const cy = crop.y + crop.height * 0.5;
  const rad = (crop.straightenDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const layers = doc.layers.map((l) => {
    if (!isTransformableLayer(l)) return l;
    const lcx = l.transform.x + l.transform.width * 0.5;
    const lcy = l.transform.y + l.transform.height * 0.5;
    const dx = lcx - cx;
    const dy = lcy - cy;
    const rx = dx * cos - dy * sin + newW * 0.5;
    const ry = dx * sin + dy * cos + newH * 0.5;
    return {
      ...l,
      transform: {
        ...l.transform,
        x: Math.round(rx - l.transform.width * 0.5),
        y: Math.round(ry - l.transform.height * 0.5),
        rotation: l.transform.rotation + crop.straightenDeg,
      },
    };
  });

  return {
    ...doc,
    width: newW,
    height: newH,
    layers,
    updatedAt: Date.now(),
  };
}

/**
 * Applies adjustments directly to the selected layer (affecting ONLY that layer!),
 * or to a global Adjustment Layer when an adjustment layer is selected (or nothing is selected).
 */
export function patchActiveAdjustment(
  doc: PhotoDocument,
  patch: Partial<PhotoAdjustmentParams>,
  fallbackKind: PhotoAdjustmentKind = 'exposure'
): PhotoDocument {
  const selected = getSelectedLayer(doc);
  if (selected && selected.kind !== 'group') {
    const baseAdj = selected.adjustments || createDefaultAdjustments();
    return updateLayerById(doc, selected.id, (l) => ({
      ...l,
      adjustments: { ...baseAdj, ...patch },
    }));
  }
  const existingAdj = doc.layers.find((l) => l.kind === 'adjustment');
  if (existingAdj && existingAdj.adjustments) {
    const updated = updateLayerById(doc, existingAdj.id, (l) => ({
      ...l,
      adjustments: { ...l.adjustments!, ...patch },
    }));
    return { ...updated, selectedLayerId: existingAdj.id };
  }
  const created = createAdjustmentLayer(fallbackKind);
  created.adjustments = { ...created.adjustments!, ...patch };
  return insertLayerAboveSelected(doc, created);
}
