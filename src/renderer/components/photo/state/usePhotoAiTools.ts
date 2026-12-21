import { useCallback, useEffect, useRef, useState } from 'react';
import { PhotoAssetInfo, PhotoDocument, PhotoLayer } from '@shared/types/photo';
import {
  PhotoAiCapabilities,
  PhotoAiJobProgressEvent,
  PhotoAiModelProgressEvent,
  PhotoAiRembgModelId,
  PhotoAiRembgOutputMode,
  PhotoAiUpscaleEngine,
  PhotoAiUpscaleScale,
  PhotoAiUpscaleTarget,
} from '@shared/types/photoAi';
import { PhotoGpuRenderer } from '../engine/PhotoGpuRenderer';
import { PhotoAiComparePreview } from '../PhotoAiCompareModal';
import {
  getSelectedLayer,
  insertLayerAboveSelected,
  updateLayerById,
} from './photoLayerOps';
import {
  assetToObjectUrl,
  buildMaskedCutoutPreviewUrl,
  makeAiId,
  projectMatteToDocMaskCanvas,
  rgbaToObjectUrl,
} from './photoAiPreviewHelper';

export interface PhotoAiBusyState {
  kind: 'upscale' | 'rembg';
  label: string;
  percent: number;
  gpuName?: string | null;
}

type PendingAiCommit =
  | {
      kind: 'upscale';
      asset: PhotoAssetInfo;
      engineName: string;
      scale: PhotoAiUpscaleScale;
      target: PhotoAiUpscaleTarget;
      singleSimpleLayer: boolean;
      selectedLayerId: string | null;
      preview: PhotoAiComparePreview;
    }
  | {
      kind: 'rembg';
      asset: PhotoAssetInfo;
      outputMode: PhotoAiRembgOutputMode;
      useImageLayer: boolean;
      selectedLayer: PhotoLayer | null;
      preview: PhotoAiComparePreview;
    };

interface UsePhotoAiToolsOptions {
  activeDoc: PhotoDocument | null;
  rendererRef: React.RefObject<PhotoGpuRenderer | null>;
  ensureAssetsPersisted: (doc: PhotoDocument) => Promise<void>;
  commitDocChange: (label: string, mutator: (doc: PhotoDocument) => PhotoDocument) => void;
  showToast: (msg: string) => void;
  fitViewForSize: (width: number, height: number) => void;
  onThumbsUpdated: () => void;
}

export function usePhotoAiTools({
  activeDoc,
  rendererRef,
  ensureAssetsPersisted,
  commitDocChange,
  showToast,
  fitViewForSize,
  onThumbsUpdated,
}: UsePhotoAiToolsOptions) {
  const [capabilities, setCapabilities] = useState<PhotoAiCapabilities | null>(null);
  const [downloadingModelId, setDownloadingModelId] = useState<string | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<PhotoAiModelProgressEvent | null>(null);
  const [busyTask, setBusyTask] = useState<PhotoAiBusyState | null>(null);
  const [pendingCommit, setPendingCommit] = useState<PendingAiCommit | null>(null);
  const [applyingPreview, setApplyingPreview] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pendingRef = useRef<PendingAiCommit | null>(null);
  pendingRef.current = pendingCommit;

  const revokePreviewUrls = (preview?: PhotoAiComparePreview | null) => {
    if (!preview) return;
    if (preview.beforeUrl.startsWith('blob:')) URL.revokeObjectURL(preview.beforeUrl);
    if (preview.afterUrl.startsWith('blob:')) URL.revokeObjectURL(preview.afterUrl);
  };

  useEffect(() => {
    return () => {
      revokePreviewUrls(pendingRef.current?.preview);
    };
  }, []);

  const refreshCapabilities = useCallback(async () => {
    if (!window.solsticeAPI?.photoAiGetCapabilities) return;
    const caps = await window.solsticeAPI.photoAiGetCapabilities();
    setCapabilities(caps);
  }, []);

  useEffect(() => {
    void refreshCapabilities();
    const unModel = window.solsticeAPI?.photoAiOnModelProgress?.((ev) => {
      setDownloadProgress(ev);
      if (ev.stage === 'ready' || ev.stage === 'canceled') {
        setDownloadingModelId((curr) => (curr === ev.modelId ? null : curr));
      }
    });
    const unJob = window.solsticeAPI?.photoAiOnJobProgress?.((ev: PhotoAiJobProgressEvent) => {
      setBusyTask((prev) =>
        prev
          ? {
              ...prev,
              label: ev.detail || prev.label,
              percent: ev.percent,
              gpuName: ev.gpuName ?? prev.gpuName,
            }
          : prev
      );
    });
    return () => {
      unModel?.();
      unJob?.();
    };
  }, [refreshCapabilities]);

  const downloadModel = useCallback(
    async (modelId: string) => {
      if (!window.solsticeAPI?.photoAiDownloadModel || downloadingModelId) return;
      setErrorMessage(null);
      setDownloadingModelId(modelId);
      setDownloadProgress({
        modelId,
        downloadedBytes: 0,
        totalBytes: 0,
        percent: 0,
        stage: 'downloading',
      });
      const res = await window.solsticeAPI.photoAiDownloadModel(modelId);
      setDownloadingModelId(null);
      setDownloadProgress(null);
      if (res.capabilities) setCapabilities(res.capabilities);
      if (res.success) {
        showToast('AI model downloaded and ready offline');
      } else if (res.error && !res.error.toLowerCase().includes('canceled')) {
        setErrorMessage(res.error);
      }
    },
    [downloadingModelId, showToast]
  );

  const cancelDownload = useCallback(async (modelId: string) => {
    await window.solsticeAPI?.photoAiCancelDownload?.(modelId);
    setDownloadingModelId(null);
    setDownloadProgress(null);
  }, []);

  const cancelJob = useCallback(async () => {
    await window.solsticeAPI?.photoAiCancelJob?.();
  }, []);

  const deleteModel = useCallback(
    async (modelId: string) => {
      if (!window.solsticeAPI?.photoAiDeleteModel) return;
      setErrorMessage(null);
      const res = await window.solsticeAPI.photoAiDeleteModel(modelId);
      if (res.capabilities) setCapabilities(res.capabilities);
      if (res.success) {
        showToast('AI model removed to free disk space');
      } else if (res.error) {
        setErrorMessage(res.error);
      }
    },
    [showToast]
  );

  const runUpscale = useCallback(
    async (opts: {
      engine: PhotoAiUpscaleEngine;
      scale: PhotoAiUpscaleScale;
      denoise: number;
      target: PhotoAiUpscaleTarget;
    }) => {
      if (!activeDoc || !rendererRef.current || busyTask || pendingCommit) return;
      const api = window.solsticeAPI;
      if (!api?.photoAiUpscaleAsset || !api?.photoAiUpscaleRgbaRaw) return;

      const selected = getSelectedLayer(activeDoc);
      const engineName = opts.engine.startsWith('waifu2x') ? 'Waifu2x' : 'Real-ESRGAN';
      const actionVerb = opts.scale === 1 ? 'Denoising' : `Upscaling ${opts.scale}×`;
      setErrorMessage(null);
      setBusyTask({
        kind: 'upscale',
        label: `${actionVerb} with ${engineName}...`,
        percent: 3,
      });

      try {
        await ensureAssetsPersisted(activeDoc);

        if (opts.target === 'layer') {
          if (!selected || selected.kind !== 'image' || !selected.assetId) {
            setErrorMessage('Select an image layer to upscale, or switch target to Canvas.');
            return;
          }
          const res = await api.photoAiUpscaleAsset({
            assetId: selected.assetId,
            engine: opts.engine,
            scale: opts.scale,
            denoise: opts.denoise,
          });
          if (res.canceled) {
            showToast('Upscale canceled');
            return;
          }
          if (!res.success || !res.asset) {
            setErrorMessage(res.error || 'Upscale failed.');
            return;
          }
          const [beforeUrl, afterUrl] = await Promise.all([
            assetToObjectUrl(selected.assetId),
            assetToObjectUrl(res.asset.assetId),
          ]);
          const beforeW = selected.naturalWidth || selected.transform.width;
          const beforeH = selected.naturalHeight || selected.transform.height;
          setPendingCommit({
            kind: 'upscale',
            asset: res.asset,
            engineName,
            scale: opts.scale,
            target: 'layer',
            singleSimpleLayer: false,
            selectedLayerId: selected.id,
            preview: {
              kind: 'upscale',
              title: opts.scale === 1 ? `${engineName} · 1× Denoise` : `${engineName} · ${opts.scale}× Upscale`,
              subtitle: `Layer · ${beforeW}×${beforeH} → ${res.asset.width}×${res.asset.height}`,
              beforeUrl,
              afterUrl,
              beforeWidth: beforeW,
              beforeHeight: beforeH,
              afterWidth: res.asset.width,
              afterHeight: res.asset.height,
            },
          });
          return;
        }

        const singleSimpleLayer =
          activeDoc.layers.length === 1 &&
          activeDoc.layers[0].kind === 'image' &&
          Boolean(activeDoc.layers[0].assetId) &&
          !activeDoc.layers[0].mask?.enabled &&
          !activeDoc.layers[0].effectStack?.some((e) => e.enabled) &&
          activeDoc.layers[0].transform.rotation === 0 &&
          activeDoc.layers[0].transform.x === 0 &&
          activeDoc.layers[0].transform.y === 0 &&
          activeDoc.layers[0].transform.width === activeDoc.width &&
          activeDoc.layers[0].transform.height === activeDoc.height;

        let canvasRgba: Uint8Array | null = null;
        if (!singleSimpleLayer) {
          canvasRgba = rendererRef.current.renderFullResolutionRgba(activeDoc);
        }

        const res = singleSimpleLayer
          ? await api.photoAiUpscaleAsset({
              assetId: activeDoc.layers[0].assetId!,
              engine: opts.engine,
              scale: opts.scale,
              denoise: opts.denoise,
            })
          : await api.photoAiUpscaleRgbaRaw({
              rgba: canvasRgba!,
              width: activeDoc.width,
              height: activeDoc.height,
              engine: opts.engine,
              scale: opts.scale,
              denoise: opts.denoise,
            });

        if (res.canceled) {
          showToast('Upscale canceled');
          return;
        }
        if (!res.success || !res.asset) {
          setErrorMessage(res.error || 'Canvas upscale failed.');
          return;
        }

        const [beforeUrl, afterUrl] = await Promise.all([
          singleSimpleLayer
            ? assetToObjectUrl(activeDoc.layers[0].assetId!)
            : rgbaToObjectUrl(canvasRgba!, activeDoc.width, activeDoc.height),
          assetToObjectUrl(res.asset.assetId),
        ]);

        setPendingCommit({
          kind: 'upscale',
          asset: res.asset,
          engineName,
          scale: opts.scale,
          target: 'canvas',
          singleSimpleLayer,
          selectedLayerId: selected?.id ?? null,
          preview: {
            kind: 'upscale',
            title: opts.scale === 1 ? `${engineName} · 1× Denoise` : `${engineName} · ${opts.scale}× Upscale`,
            subtitle: `Canvas · ${activeDoc.width}×${activeDoc.height} → ${res.asset.width}×${res.asset.height}`,
            beforeUrl,
            afterUrl,
            beforeWidth: activeDoc.width,
            beforeHeight: activeDoc.height,
            afterWidth: res.asset.width,
            afterHeight: res.asset.height,
          },
        });
      } catch (err) {
        setErrorMessage(String(err));
      } finally {
        setBusyTask(null);
      }
    },
    [activeDoc, busyTask, ensureAssetsPersisted, pendingCommit, rendererRef, showToast]
  );

  const runRemoveBackground = useCallback(
    async (opts: { modelId: PhotoAiRembgModelId; outputMode: PhotoAiRembgOutputMode }) => {
      if (!activeDoc || !rendererRef.current || busyTask || pendingCommit) return;
      const api = window.solsticeAPI;
      if (!api?.photoAiRemoveBgAsset || !api?.photoAiRemoveBgRgbaRaw) return;

      const selected = getSelectedLayer(activeDoc);
      const useImageLayer = Boolean(selected && selected.kind === 'image' && selected.assetId);
      setErrorMessage(null);
      setBusyTask({
        kind: 'rembg',
        label: 'Starting local AI cutout...',
        percent: 5,
      });

      try {
        await ensureAssetsPersisted(activeDoc);
        let canvasRgba: Uint8Array | null = null;
        if (!useImageLayer) {
          canvasRgba = rendererRef.current.renderFullResolutionRgba(activeDoc);
        }

        const res = useImageLayer
          ? await api.photoAiRemoveBgAsset({
              assetId: selected!.assetId!,
              modelId: opts.modelId,
              outputMode: opts.outputMode,
            })
          : await api.photoAiRemoveBgRgbaRaw({
              rgba: canvasRgba!,
              width: activeDoc.width,
              height: activeDoc.height,
              modelId: opts.modelId,
              outputMode: opts.outputMode,
            });

        if (res.canceled) {
          showToast('Background removal canceled');
          return;
        }
        if (!res.success || !res.asset) {
          setErrorMessage(res.error || 'Background removal failed.');
          return;
        }

        const beforeUrl = useImageLayer
          ? await assetToObjectUrl(selected!.assetId!)
          : await rgbaToObjectUrl(canvasRgba!, activeDoc.width, activeDoc.height);

        const afterUrl =
          opts.outputMode === 'layer-mask'
            ? await buildMaskedCutoutPreviewUrl(beforeUrl, res.asset.assetId)
            : await assetToObjectUrl(res.asset.assetId);

        const bw = useImageLayer ? selected!.naturalWidth || selected!.transform.width : activeDoc.width;
        const bh = useImageLayer ? selected!.naturalHeight || selected!.transform.height : activeDoc.height;

        setPendingCommit({
          kind: 'rembg',
          asset: res.asset,
          outputMode: opts.outputMode,
          useImageLayer,
          selectedLayer: selected ? { ...selected } : null,
          preview: {
            kind: 'rembg',
            title: 'Remove Background',
            subtitle:
              opts.outputMode === 'layer-mask'
                ? 'Will apply as an editable Layer Mask'
                : 'Will create a transparent Cutout Layer',
            beforeUrl,
            afterUrl,
            beforeWidth: bw,
            beforeHeight: bh,
            afterWidth: res.asset.width,
            afterHeight: res.asset.height,
            showCheckerboard: true,
          },
        });
      } catch (err) {
        setErrorMessage(String(err));
      } finally {
        setBusyTask(null);
      }
    },
    [activeDoc, busyTask, ensureAssetsPersisted, pendingCommit, rendererRef, showToast]
  );

  const discardPendingPreview = useCallback(async () => {
    const cur = pendingRef.current;
    if (!cur) return;
    revokePreviewUrls(cur.preview);
    setPendingCommit(null);
    await window.solsticeAPI?.photoAiDiscardAsset?.(cur.asset.assetId);
    showToast('AI preview discarded');
  }, [showToast]);

  const applyPendingPreview = useCallback(async () => {
    const cur = pendingRef.current;
    if (!cur || !activeDoc || !rendererRef.current || applyingPreview) return;
    setApplyingPreview(true);
    try {
      if (cur.kind === 'upscale') {
        const newAsset = cur.asset;
        await rendererRef.current.tiles.ensureLoaded(newAsset.assetId);
        onThumbsUpdated();

        if (cur.target === 'layer' && cur.selectedLayerId) {
          const targetId = cur.selectedLayerId;
          commitDocChange(
            cur.scale === 1
              ? `AI Denoise (${cur.engineName})`
              : `AI Upscale ${cur.scale}× (${cur.engineName})`,
            (d) =>
              updateLayerById(d, targetId, (l) => ({
                ...l,
                assetId: newAsset.assetId,
                naturalWidth: newAsset.width,
                naturalHeight: newAsset.height,
              }))
          );
          showToast(`Applied · ${newAsset.width} × ${newAsset.height} px`);
        } else {
          const s = cur.scale;
          commitDocChange(
            s === 1
              ? `AI Denoise Canvas (${cur.engineName})`
              : `AI Upscale Canvas ${s}× (${cur.engineName})`,
            (d) => {
              if (cur.singleSimpleLayer && d.layers.length === 1) {
                const only = d.layers[0];
                return {
                  ...d,
                  width: newAsset.width,
                  height: newAsset.height,
                  layers: [
                    {
                      ...only,
                      assetId: newAsset.assetId,
                      naturalWidth: newAsset.width,
                      naturalHeight: newAsset.height,
                      transform: {
                        ...only.transform,
                        x: 0,
                        y: 0,
                        width: newAsset.width,
                        height: newAsset.height,
                      },
                    },
                  ],
                };
              }
              const scaledLayers = d.layers.map((l) => ({
                ...l,
                transform: {
                  ...l.transform,
                  x: Math.round(l.transform.x * s),
                  y: Math.round(l.transform.y * s),
                  width: Math.round(l.transform.width * s),
                  height: Math.round(l.transform.height * s),
                },
              }));
              const topLayer: PhotoLayer = {
                id: makeAiId('layer'),
                name: s === 1 ? `Denoised (${cur.engineName})` : `Upscaled ${s}× (${cur.engineName})`,
                kind: 'image',
                visible: true,
                locked: false,
                opacity: 100,
                blendMode: 'normal',
                parentId: null,
                assetId: newAsset.assetId,
                naturalWidth: newAsset.width,
                naturalHeight: newAsset.height,
                transform: {
                  x: 0,
                  y: 0,
                  width: newAsset.width,
                  height: newAsset.height,
                  rotation: 0,
                  flipX: false,
                  flipY: false,
                },
              };
              return {
                ...d,
                width: newAsset.width,
                height: newAsset.height,
                layers: [topLayer, ...scaledLayers],
                selectedLayerId: topLayer.id,
              };
            }
          );
          fitViewForSize(newAsset.width, newAsset.height);
          showToast(`Applied · ${newAsset.width} × ${newAsset.height} px`);
        }
      } else {
        const outAsset = cur.asset;
        if (cur.outputMode === 'layer-mask' && cur.useImageLayer && cur.selectedLayer) {
          const sel = cur.selectedLayer;
          const t = sel.transform;
          const alignsFullCanvas =
            Math.round(t.x) === 0 &&
            Math.round(t.y) === 0 &&
            Math.round(t.width) === Math.round(activeDoc.width) &&
            Math.round(t.height) === Math.round(activeDoc.height) &&
            !t.rotation &&
            !t.flipX &&
            !t.flipY;

          let finalMaskAssetId = outAsset.assetId;
          if (alignsFullCanvas) {
            await rendererRef.current.tiles.ensureMaskLoaded(finalMaskAssetId);
          } else {
            const maskCanvas = await projectMatteToDocMaskCanvas(
              outAsset.assetId,
              activeDoc,
              sel
            );
            finalMaskAssetId = `${makeAiId('mask')}.png`;
            rendererRef.current.tiles.registerMaskCanvas(finalMaskAssetId, maskCanvas);
            rendererRef.current.tiles.markPendingPersist(finalMaskAssetId);
          }

          commitDocChange('AI Remove Background (Mask)', (d) =>
            updateLayerById(d, sel.id, (l) => ({
              ...l,
              mask: {
                enabled: true,
                inverted: false,
                shape: 'painted',
                x: 0,
                y: 0,
                width: 1,
                height: 1,
                feather: 0,
                assetId: finalMaskAssetId,
              },
            }))
          );
          showToast('Background removed as editable Layer Mask');
        } else {
          await rendererRef.current.tiles.ensureLoaded(outAsset.assetId);
          onThumbsUpdated();
          const sel = cur.selectedLayer;
          const cutoutLayer: PhotoLayer = {
            id: makeAiId('layer'),
            name: cur.useImageLayer && sel ? `${sel.name} · Cutout` : 'AI Cutout',
            kind: 'image',
            visible: true,
            locked: false,
            opacity: cur.useImageLayer && sel ? sel.opacity : 100,
            blendMode: cur.useImageLayer && sel ? sel.blendMode : 'normal',
            parentId: cur.useImageLayer && sel ? sel.parentId : null,
            assetId: outAsset.assetId,
            naturalWidth: outAsset.width,
            naturalHeight: outAsset.height,
            transform:
              cur.useImageLayer && sel
                ? { ...sel.transform }
                : {
                    x: 0,
                    y: 0,
                    width: activeDoc.width,
                    height: activeDoc.height,
                    rotation: 0,
                    flipX: false,
                    flipY: false,
                  },
          };
          commitDocChange('AI Remove Background', (d) => {
            const withOriginalHidden =
              cur.useImageLayer && sel
                ? updateLayerById(d, sel.id, (l) => ({ ...l, visible: false }))
                : d;
            return insertLayerAboveSelected(withOriginalHidden, cutoutLayer);
          });
          showToast('Background removed · Original safely kept below');
        }
      }

      revokePreviewUrls(cur.preview);
      setPendingCommit(null);
    } catch (err) {
      setErrorMessage(String(err));
    } finally {
      setApplyingPreview(false);
    }
  }, [activeDoc, applyingPreview, commitDocChange, fitViewForSize, onThumbsUpdated, rendererRef, showToast]);

  return {
    capabilities,
    downloadingModelId,
    downloadProgress,
    busyTask,
    pendingPreview: pendingCommit?.preview ?? null,
    applyingPreview,
    errorMessage,
    clearError: () => setErrorMessage(null),
    downloadModel,
    cancelDownload,
    cancelJob,
    deleteModel,
    runUpscale,
    runRemoveBackground,
    applyPendingPreview,
    discardPendingPreview,
  };
}
