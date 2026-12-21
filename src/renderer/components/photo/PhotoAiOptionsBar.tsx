import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  Download,
  Loader2,
  Maximize2,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import { PhotoDocument } from '@shared/types/photo';
import {
  PhotoAiCapabilities,
  PhotoAiModelProgressEvent,
  PhotoAiRembgModelId,
  PhotoAiRembgOutputMode,
  PhotoAiSubTool,
  PhotoAiUpscaleEngine,
  PhotoAiUpscaleScale,
  PhotoAiUpscaleTarget,
} from '@shared/types/photoAi';
import { PhotoDropdown } from './PhotoControls';
import { getSelectedLayer } from './state/photoLayerOps';
import { PhotoAiBusyState } from './state/usePhotoAiTools';
import { cn } from '@/lib/utils';

export interface PhotoAiBarProps {
  doc: PhotoDocument | null;
  activeAiTool: PhotoAiSubTool;
  capabilities: PhotoAiCapabilities | null;
  downloadingModelId: string | null;
  downloadProgress: PhotoAiModelProgressEvent | null;
  busyTask: PhotoAiBusyState | null;
  errorMessage: string | null;
  onClearError: () => void;
  onDownloadModel: (modelId: string) => void;
  onCancelDownload: (modelId: string) => void;
  onCancelJob: () => void;
  onDeleteModel: (modelId: string) => void;
  onRunUpscale: (opts: {
    engine: PhotoAiUpscaleEngine;
    scale: PhotoAiUpscaleScale;
    denoise: number;
    target: PhotoAiUpscaleTarget;
  }) => void;
  onRunRemoveBg: (opts: {
    modelId: PhotoAiRembgModelId;
    outputMode: PhotoAiRembgOutputMode;
  }) => void;
}

const DENOISE_DROPDOWN = [
  { value: '-1', label: 'Noise: Off' },
  { value: '0', label: 'Noise: Soft' },
  { value: '1', label: 'Noise: Med' },
  { value: '2', label: 'Noise: High' },
  { value: '3', label: 'Noise: Max' },
];

function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1000) return `${(mb / 1024).toFixed(2)} GB`;
  return `${Math.round(mb)} MB`;
}

/** Single-row top options bar controls for AI Upscale (Real-ESRGAN / Waifu2x) and Remove Background (BiRefNet). */
export const PhotoAiOptionsBar: React.FC<PhotoAiBarProps> = ({
  doc,
  activeAiTool,
  capabilities,
  downloadingModelId,
  downloadProgress,
  busyTask,
  errorMessage,
  onClearError,
  onDownloadModel,
  onCancelDownload,
  onCancelJob,
  onDeleteModel,
  onRunUpscale,
  onRunRemoveBg,
}) => {
  // Upscale controls
  const [engine, setEngine] = useState<PhotoAiUpscaleEngine>('realesrgan');
  const [scale, setScale] = useState<PhotoAiUpscaleScale>(2);
  const [denoise, setDenoise] = useState<number>(1);
  const [target, setTarget] = useState<PhotoAiUpscaleTarget>('canvas');

  // Remove Background controls
  const [modelId, setModelId] = useState<PhotoAiRembgModelId>('birefnet-lite');
  const [outputMode, setOutputMode] = useState<PhotoAiRembgOutputMode>('cutout-layer');
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const modelBtnRef = useRef<HTMLButtonElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!modelMenuOpen) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (modelBtnRef.current?.contains(t) || modelMenuRef.current?.contains(t)) return;
      setModelMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModelMenuOpen(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [modelMenuOpen]);

  if (!doc) {
    return <span className="text-[12px] text-[#8a8a96]">Open an image to use local AI tools</span>;
  }

  const selected = getSelectedLayer(doc);
  const hasImageLayer = Boolean(selected && selected.kind === 'image' && selected.assetId);

  if (activeAiTool === 'upscale') {
    const effectiveTarget: PhotoAiUpscaleTarget = hasImageLayer ? target : 'canvas';
    const baseW =
      effectiveTarget === 'layer' && selected?.naturalWidth ? selected.naturalWidth : doc.width;
    const baseH =
      effectiveTarget === 'layer' && selected?.naturalHeight ? selected.naturalHeight : doc.height;
    const isWaifu = engine.startsWith('waifu2x');
    const effectiveScale: PhotoAiUpscaleScale = !isWaifu && scale === 1 ? 2 : scale;
    const outW = baseW * effectiveScale;
    const outH = baseH * effectiveScale;
    const exceedsSafeLimit = outW > 16384 || outH > 16384 || outW * outH > 120_000_000;
    const engineReady = capabilities
      ? isWaifu
        ? capabilities.waifu2xReady
        : capabilities.realesrganReady
      : true;
    const isRunning = busyTask?.kind === 'upscale';
    const scaleChoices: PhotoAiUpscaleScale[] = isWaifu ? [1, 2, 4] : [2, 4];

    return (
      <>
        <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[#1c1c1f] shrink-0">
          {(
            [
              ['realesrgan', 'Photo (Real-ESRGAN)'],
              ['waifu2x', 'Anime (Waifu2x)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              disabled={Boolean(busyTask)}
              onClick={() => {
                setEngine(id);
                if (id === 'realesrgan' && scale === 1) setScale(2);
              }}
              className={cn(
                'h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer',
                engine === id ? 'bg-[#36363d] text-white' : 'text-[#9898a2] hover:text-white'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[#1c1c1f] shrink-0">
          {scaleChoices.map((s) => (
            <button
              key={s}
              type="button"
              disabled={Boolean(busyTask)}
              onClick={() => setScale(s)}
              title={s === 1 ? 'Clean noise & artifacts without changing resolution' : `Upscale ${s}×`}
              className={cn(
                'h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium photo-tabular transition-colors cursor-pointer',
                effectiveScale === s ? 'bg-[#36363d] text-white' : 'text-[#9898a2] hover:text-white'
              )}
            >
              {s === 1 ? '1× Denoise' : `${s}×`}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[#1c1c1f] shrink-0">
          <button
            type="button"
            disabled={Boolean(busyTask)}
            onClick={() => setTarget('canvas')}
            className={cn(
              'h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer',
              effectiveTarget === 'canvas' ? 'bg-[#36363d] text-white' : 'text-[#9898a2] hover:text-white'
            )}
          >
            Canvas
          </button>
          <button
            type="button"
            disabled={Boolean(busyTask) || !hasImageLayer}
            onClick={() => setTarget('layer')}
            title={hasImageLayer ? 'Upscale only the selected image layer' : 'Select an image layer first'}
            className={cn(
              'h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium',
              effectiveTarget === 'layer'
                ? 'bg-[#36363d] text-white cursor-pointer'
                : hasImageLayer
                  ? 'text-[#9898a2] hover:text-white cursor-pointer'
                  : 'text-[#62626c] cursor-not-allowed'
            )}
          >
            Layer
          </button>
        </div>

        {isWaifu && (
          <PhotoDropdown
            value={String(denoise)}
            options={DENOISE_DROPDOWN}
            onChange={(v) => setDenoise(Number(v))}
            className="w-[108px] shrink-0"
            menuWidthClass="w-[126px]"
          />
        )}

        <span
          title={
            exceedsSafeLimit
              ? 'Exceeds the 16,384 px / 120 MP safe memory cap — use 2× or 1× Denoise on large photos'
              : undefined
          }
          className={cn(
            'text-[11.5px] photo-tabular shrink-0',
            exceedsSafeLimit ? 'text-[#e08b8b]' : 'text-[#8e8e9a]'
          )}
        >
          {baseW}×{baseH} → {outW}×{outH}
          {exceedsSafeLimit ? ' · Over 16K limit (use 2×)' : ''}
        </span>

        {errorMessage && (
          <span className="inline-flex items-center gap-1 min-w-0 flex-1 max-w-[320px] text-[11px] text-[#f2b8be]">
            <span className="truncate" title={errorMessage}>
              {errorMessage}
            </span>
            <button
              type="button"
              onClick={onClearError}
              className="shrink-0 hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        )}

        {isRunning ? (
          <div className="ml-auto inline-flex items-center gap-2 shrink-0">
            <div className="w-[88px] h-1.5 rounded-full bg-[#18181b] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#8f74c9] transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(4, busyTask.percent))}%` }}
              />
            </div>
            <span className="text-[11px] text-[#dcdce6] photo-tabular">
              {Math.round(busyTask.percent)}%
            </span>
            <button
              type="button"
              onClick={onCancelJob}
              className="h-[25px] px-2.5 rounded-[6px] bg-[#35353d] hover:bg-[#42424c] text-[11.5px] text-[#e4e4ec] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={Boolean(busyTask) || !engineReady || exceedsSafeLimit}
            onClick={() =>
              onRunUpscale({ engine, scale: effectiveScale, denoise, target: effectiveTarget })
            }
            className="ml-auto h-[27px] px-3 rounded-[7px] bg-[#624e94] hover:bg-[#705ba4] disabled:opacity-45 disabled:pointer-events-none text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>{effectiveScale === 1 ? 'Denoise 1×' : `Upscale ${effectiveScale}×`}</span>
          </button>
        )}
      </>
    );
  }

  // Remove Background top bar controls
  const rembgModels = (capabilities?.models || []).filter((m) => m.kind === 'rembg');
  const activeModel = rembgModels.find((m) => m.id === modelId) || rembgModels[0];
  const isDownloadingThis = downloadingModelId === modelId;
  const isInstalled = Boolean(activeModel?.installed);
  const onnxReady = capabilities ? capabilities.onnxReady : true;
  const effectiveOutput: PhotoAiRembgOutputMode = hasImageLayer ? outputMode : 'cutout-layer';
  const isRunning = busyTask?.kind === 'rembg';

  const openModelMenu = () => {
    if (modelMenuOpen) {
      setModelMenuOpen(false);
      return;
    }
    const r = modelBtnRef.current?.getBoundingClientRect();
    if (r) {
      setMenuPos({
        top: r.bottom + 8,
        left: Math.max(10, Math.min(window.innerWidth - 310, r.left)),
      });
    }
    setModelMenuOpen(true);
  };

  return (
    <>
      {/* Model picker trigger + anchored download/manage popover */}
      <button
        ref={modelBtnRef}
        type="button"
        onClick={openModelMenu}
        className="h-[27px] px-2.5 rounded-[7px] bg-[#1c1c1f] hover:bg-[#323238] text-[#e8e8ee] text-[12px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
      >
        <span>{activeModel?.name || 'BiRefNet Lite'}</span>
        <span
          className={cn(
            'text-[10.5px] photo-tabular',
            isInstalled ? 'text-[#9ad1a5]' : 'text-[#8e8e9a]'
          )}
        >
          {isInstalled ? 'Ready' : formatMb(activeModel?.approxBytes || 224_000_000)}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[#8c8c98]" />
      </button>

      <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[#1c1c1f] shrink-0">
        <button
          type="button"
          disabled={Boolean(busyTask)}
          onClick={() => setOutputMode('cutout-layer')}
          className={cn(
            'h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer',
            effectiveOutput === 'cutout-layer'
              ? 'bg-[#36363d] text-white'
              : 'text-[#9898a2] hover:text-white'
          )}
        >
          Cutout Layer
        </button>
        <button
          type="button"
          disabled={Boolean(busyTask) || !hasImageLayer}
          onClick={() => setOutputMode('layer-mask')}
          title={
            hasImageLayer
              ? 'Apply as a non-destructive painted Layer Mask'
              : 'Select an image layer to apply as a Layer Mask'
          }
          className={cn(
            'h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium',
            effectiveOutput === 'layer-mask'
              ? 'bg-[#36363d] text-white cursor-pointer'
              : hasImageLayer
                ? 'text-[#9898a2] hover:text-white cursor-pointer'
                : 'text-[#62626c] cursor-not-allowed'
          )}
        >
          Editable Mask
        </button>
      </div>

      {isDownloadingThis && downloadProgress && (
        <div className="inline-flex items-center gap-2 shrink-0">
          <div className="w-[96px] h-1.5 rounded-full bg-[#18181b] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#8f74c9] transition-[width] duration-150"
              style={{ width: `${Math.min(100, Math.max(2, downloadProgress.percent))}%` }}
            />
          </div>
          <span className="text-[11px] text-[#a8a8b4] photo-tabular">
            {Math.round(downloadProgress.percent)}%
          </span>
          <button
            type="button"
            onClick={() => onCancelDownload(modelId)}
            className="h-[24px] px-2 rounded-[6px] text-[11px] text-[#c8c8d2] hover:text-white hover:bg-[#35353c] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {errorMessage && (
        <span className="inline-flex items-center gap-1 text-[11px] text-[#f2b8be] shrink-0">
          <span className="max-w-[200px] truncate" title={errorMessage}>
            {errorMessage}
          </span>
          <button type="button" onClick={onClearError} className="hover:text-white cursor-pointer">
            <X className="w-3 h-3" />
          </button>
        </span>
      )}

      {!isInstalled ? (
        <button
          type="button"
          disabled={Boolean(downloadingModelId) || Boolean(busyTask) || !onnxReady || !activeModel}
          onClick={() => activeModel && onDownloadModel(activeModel.id)}
          className="ml-auto h-[27px] px-3 rounded-[7px] bg-[#383842] hover:bg-[#444450] disabled:opacity-45 disabled:pointer-events-none text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          {isDownloadingThis ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Downloading...</span>
            </>
          ) : (
            <>
              <Download className="w-3.5 h-3.5" />
              <span>Download ({formatMb(activeModel?.approxBytes || 224_000_000)})</span>
            </>
          )}
        </button>
      ) : isRunning ? (
        <div className="ml-auto inline-flex items-center gap-2 shrink-0">
          <div className="w-[88px] h-1.5 rounded-full bg-[#18181b] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#8f74c9] transition-[width] duration-150"
              style={{ width: `${Math.min(100, Math.max(4, busyTask.percent))}%` }}
            />
          </div>
          <span className="text-[11px] text-[#dcdce6] photo-tabular">
            {Math.round(busyTask.percent)}%
          </span>
          <button
            type="button"
            onClick={onCancelJob}
            className="h-[25px] px-2.5 rounded-[6px] bg-[#35353d] hover:bg-[#42424c] text-[11.5px] text-[#e4e4ec] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={Boolean(busyTask) || Boolean(downloadingModelId) || !onnxReady}
          onClick={() => onRunRemoveBg({ modelId, outputMode: effectiveOutput })}
          className="ml-auto h-[27px] px-3 rounded-[7px] bg-[#624e94] hover:bg-[#705ba4] disabled:opacity-45 disabled:pointer-events-none text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Scissors className="w-3.5 h-3.5" />
          <span>Remove Background</span>
        </button>
      )}

      {/* Anchored Matte Model Manager Popover */}
      {modelMenuOpen &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={modelMenuRef}
            style={{ position: 'fixed', top: menuPos.top, left: menuPos.left }}
            className="z-[96] w-[296px] p-2 rounded-[11px] bg-[#27272c] shadow-[0_16px_40px_rgba(0,0,0,0.58)] space-y-1.5"
          >
            <div className="px-1.5 pt-0.5 pb-1 flex items-center justify-between text-[11px] text-[#92929e]">
              <span className="font-medium text-[#d8d8e2]">Background Removal Models</span>
              <span>Saved offline</span>
            </div>
            {rembgModels.map((model) => {
              const isSelected = model.id === modelId;
              const isDl = downloadingModelId === model.id;
              return (
                <div
                  key={model.id}
                  onClick={() => {
                    if (!busyTask) {
                      setModelId(model.id as PhotoAiRembgModelId);
                      if (model.installed) setModelMenuOpen(false);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!busyTask) setModelId(model.id as PhotoAiRembgModelId);
                    }
                  }}
                  className={cn(
                    'rounded-[8px] px-2.5 py-2 transition-colors cursor-pointer select-none',
                    isSelected ? 'bg-[#36363f]' : 'bg-[#1f1f24] hover:bg-[#2c2c34]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[#f2f2f6] truncate">
                      {model.name}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {model.installed ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-[10.5px] text-[#9ad1a5]">
                            <Check className="w-3 h-3" />
                            <span>Ready</span>
                          </span>
                          <button
                            type="button"
                            disabled={Boolean(busyTask) || Boolean(downloadingModelId)}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteModel(model.id);
                            }}
                            title={`Delete ${model.name} (${formatMb(model.installedBytes)})`}
                            className="w-5 h-5 rounded-[5px] inline-flex items-center justify-center text-[#8a8a96] hover:text-[#e5989b] hover:bg-white/[0.06] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(downloadingModelId) || Boolean(busyTask)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setModelId(model.id as PhotoAiRembgModelId);
                            onDownloadModel(model.id);
                          }}
                          className="h-[22px] px-2 rounded-[5px] bg-[#3f3f4a] hover:bg-[#4c4c58] disabled:opacity-45 text-[10.5px] text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-2.5 h-2.5" />
                          <span>{formatMb(model.approxBytes)}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[10.5px] text-[#8d8d9a] mt-0.5 leading-snug">{model.subtitle}</p>
                  {isDl && downloadProgress && (
                    <div className="mt-2 space-y-1">
                      <div className="h-1.5 rounded-full bg-[#18181b] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#8f74c9] transition-[width] duration-150"
                          style={{
                            width: `${Math.min(100, Math.max(2, downloadProgress.percent))}%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#a8a8b4] photo-tabular">
                        <span>
                          {formatMb(downloadProgress.downloadedBytes)} /{' '}
                          {formatMb(downloadProgress.totalBytes || model.approxBytes)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCancelDownload(model.id);
                          }}
                          className="text-[#d2d2dc] hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
};
