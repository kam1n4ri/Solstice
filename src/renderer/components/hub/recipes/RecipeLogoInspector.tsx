import React, { useEffect, useState } from 'react';
import { Loader2, Move, RotateCcw, Scissors, Upload } from 'lucide-react';
import { RecipeLogoInfo } from '@shared/types/recipes';
import {
  computeLogoBoxPx,
  describePlacement,
  readPlacementFromConfig,
} from './logoPlacementGeometry';
import { RecipeLogoPlacementModal } from './RecipeLogoPlacementModal';
import { cn } from '@/lib/utils';

interface RecipeLogoInspectorProps {
  cfg: Record<string, unknown>;
  onChangeConfig: (patch: Record<string, unknown>) => void;
}

const QUICK_ANCHORS: Array<{
  id: string;
  label: string;
  ax: 'left' | 'center' | 'right';
  ay: 'top' | 'center' | 'bottom';
}> = [
  { id: 'top-left', label: 'Top Left', ax: 'left', ay: 'top' },
  { id: 'top-center', label: 'Top Center', ax: 'center', ay: 'top' },
  { id: 'top-right', label: 'Top Right', ax: 'right', ay: 'top' },
  { id: 'middle-left', label: 'Middle Left', ax: 'left', ay: 'center' },
  { id: 'center', label: 'Center', ax: 'center', ay: 'center' },
  { id: 'middle-right', label: 'Middle Right', ax: 'right', ay: 'center' },
  { id: 'bottom-left', label: 'Bottom Left', ax: 'left', ay: 'bottom' },
  { id: 'bottom-center', label: 'Bottom Center', ax: 'center', ay: 'bottom' },
  { id: 'bottom-right', label: 'Bottom Right', ax: 'right', ay: 'bottom' },
];

export const RecipeLogoInspector: React.FC<RecipeLogoInspectorProps> = ({
  cfg,
  onChangeConfig,
}) => {
  const logoId = String(cfg.logoId || '');
  const originalLogoId = String(cfg.originalLogoId || '');
  const logoName = String(cfg.logoName || '');
  const confirmOnRun = Boolean(cfg.confirmOnRun ?? true);
  const placement = readPlacementFromConfig(cfg);

  const [logoInfo, setLogoInfo] = useState<RecipeLogoInfo | null>(null);
  const [busyAction, setBusyAction] = useState<'pick' | 'rembg' | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [placementOpen, setPlacementOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (!logoId) {
      setLogoInfo(null);
      return;
    }
    if (logoInfo?.logoId === logoId) return;
    window.solsticeAPI
      ?.recipesReadLogoPreview?.(logoId, logoName)
      .then((info) => {
        if (active) setLogoInfo(info);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [logoId, logoName, logoInfo?.logoId]);

  const handlePickLogo = async () => {
    if (busyAction) return;
    setErrorMsg(null);
    setStatusNote(null);
    setBusyAction('pick');
    try {
      const picked = await window.solsticeAPI?.recipesPickLogo?.();
      if (picked) {
        setLogoInfo(picked);
        onChangeConfig({
          logoId: picked.logoId,
          originalLogoId: picked.logoId,
          logoName: picked.fileName,
        });
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemoveBg = async () => {
    if (!logoId || busyAction) return;
    setErrorMsg(null);
    setStatusNote(null);
    setBusyAction('rembg');
    try {
      const cleaned = await window.solsticeAPI?.recipesRemoveLogoBg?.(logoId, logoName);
      if (cleaned) {
        setLogoInfo(cleaned);
        onChangeConfig({
          logoId: cleaned.logoId,
          originalLogoId: originalLogoId || logoId,
          logoName: cleaned.fileName,
        });
        setStatusNote(
          cleaned.bgMethod === 'ai'
            ? 'Background removed with AI cutout.'
            : 'Solid background removed cleanly.'
        );
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreOriginal = () => {
    if (!originalLogoId || originalLogoId === logoId) return;
    setStatusNote(null);
    setErrorMsg(null);
    onChangeConfig({ logoId: originalLogoId });
  };

  const previewW = 240;
  const previewH = 150;
  const miniBox = computeLogoBoxPx(
    previewW,
    previewH,
    logoInfo?.width || 120,
    logoInfo?.height || 60,
    placement
  );

  const segBtn = (active: boolean) =>
    cn(
      'flex-1 h-8 rounded-lg text-[11px] font-medium transition-colors cursor-pointer px-1.5',
      active
        ? 'bg-white dark:bg-[#34343c] text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-none'
        : 'text-slate-500 dark:text-[#9696a2] hover:text-[#141416] dark:hover:text-[#f2f2f6]'
    );

  return (
    <div className="space-y-4">
      {/* Logo file selector */}
      <div className="space-y-2">
        <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
          Logo Image
        </label>

        {!logoId ? (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handlePickLogo()}
            className="w-full h-20 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] hover:bg-slate-900/[0.05] dark:hover:bg-[#2a2a30] text-[#141416] dark:text-[#f2f2f6] flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {busyAction === 'pick' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4 text-slate-500 dark:text-[#9696a2]" />
            )}
            <span className="text-xs font-medium">Choose Logo Image</span>
            <span className="text-[10px] text-slate-400 dark:text-[#7c7c88]">
              PNG, WebP, or JPG · Saved safely inside Recipe
            </span>
          </button>
        ) : (
          <div className="rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] p-2.5 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div
                className="h-11 w-11 rounded-lg overflow-hidden shrink-0 flex items-center justify-center bg-white dark:bg-[#28282f]"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.18) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.18) 75%), linear-gradient(45deg, rgba(148,163,184,0.18) 25%, transparent 25%, transparent 75%, rgba(148,163,184,0.18) 75%)',
                  backgroundPosition: '0 0, 5px 5px',
                  backgroundSize: '10px 10px',
                }}
              >
                {logoInfo?.previewDataUrl && (
                  <img
                    src={logoInfo.previewDataUrl}
                    alt={logoName || 'Logo'}
                    className="max-h-full max-w-full object-contain p-0.5"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#141416] dark:text-[#f2f2f6] truncate">
                  {logoName || 'Saved Logo'}
                </p>
                <p className="text-[10.5px] text-slate-500 dark:text-[#8e8e9a] mt-0.5">
                  {logoInfo
                    ? `${logoInfo.width} × ${logoInfo.height} · ${
                        logoInfo.hasTransparency ? 'Transparent' : 'Solid background'
                      }`
                    : 'Loading preview...'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handlePickLogo()}
                className="h-7 px-2.5 rounded-lg bg-white dark:bg-[#2c2c33] hover:bg-slate-50 dark:hover:bg-[#35353e] text-[11px] font-medium text-[#141416] dark:text-[#f2f2f6] shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:shadow-none cursor-pointer"
              >
                Replace
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleRemoveBg()}
                className="h-7 px-2.5 rounded-lg bg-white dark:bg-[#2c2c33] hover:bg-slate-50 dark:hover:bg-[#35353e] text-[11px] font-medium text-[#141416] dark:text-[#f2f2f6] inline-flex items-center gap-1 shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:shadow-none cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'rembg' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Scissors className="h-3 w-3" />
                )}
                <span>Remove BG</span>
              </button>

              {originalLogoId && originalLogoId !== logoId && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleRestoreOriginal}
                  title="Restore original logo before background removal"
                  className="h-7 px-2 rounded-lg text-[11px] text-slate-500 dark:text-[#9696a2] hover:text-[#141416] dark:hover:text-[#f2f2f6] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Undo</span>
                </button>
              )}
            </div>
          </div>
        )}

        {statusNote && (
          <p className="text-[10.5px] text-slate-500 dark:text-[#9696a2]">{statusNote}</p>
        )}
        {errorMsg && (
          <p className="text-[11px] text-rose-600 dark:text-rose-400">{errorMsg}</p>
        )}
      </div>

      {/* Placement Mode: Ask on 1st image vs Use saved spot */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
          When Running a Batch
        </label>
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
          <button
            type="button"
            onClick={() => onChangeConfig({ confirmOnRun: true })}
            className={segBtn(confirmOnRun)}
          >
            Place on 1st image
          </button>
          <button
            type="button"
            onClick={() => onChangeConfig({ confirmOnRun: false })}
            className={segBtn(!confirmOnRun)}
          >
            Use saved spot
          </button>
        </div>
        <p className="text-[10.5px] text-slate-400 dark:text-[#7c7c88] leading-snug">
          {confirmOnRun
            ? 'Shows your 1st image so you can drag & resize the logo to the exact spot, then applies it to the whole batch.'
            : 'Runs hands-free using your exact saved coordinates.'}
        </p>
      </div>

      {/* Clickable Mini Preview + Place Visually button */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
            Saved Position
          </label>
          <span className="text-[10px] text-slate-400 dark:text-[#7c7c88] tabular-nums">
            {describePlacement(placement)}
          </span>
        </div>

        <button
          type="button"
          disabled={!logoInfo}
          onClick={() => logoInfo && setPlacementOpen(true)}
          className="group relative w-full aspect-[16/10] rounded-xl overflow-hidden bg-[linear-gradient(145deg,#e9eef5_0%,#dde5f0_100%)] dark:bg-[linear-gradient(145deg,#1d1e24_0%,#15161a_100%)] cursor-pointer disabled:cursor-default block"
        >
          <div
            className="absolute"
            style={{
              left: `${(miniBox.x / previewW) * 100}%`,
              top: `${(miniBox.y / previewH) * 100}%`,
              width: `${(miniBox.drawW / previewW) * 100}%`,
              height: `${(miniBox.drawH / previewH) * 100}%`,
            }}
          >
            {logoInfo?.previewDataUrl ? (
              <img
                src={logoInfo.previewDataUrl}
                alt="Logo placement preview"
                className="w-full h-full object-contain pointer-events-none select-none"
                style={{ opacity: placement.opacity / 100 }}
              />
            ) : (
              <div
                className="w-full h-full rounded bg-[#141416]/20 dark:bg-white/20 flex items-center justify-center text-[8px] font-semibold text-[#141416]/70 dark:text-white/70"
                style={{ opacity: placement.opacity / 100 }}
              >
                LOGO
              </div>
            )}
          </div>
          {logoInfo && (
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
              <span className="opacity-0 group-hover:opacity-100 transition-opacity h-7 px-2.5 rounded-lg bg-white/95 text-[#141416] text-[11px] font-medium inline-flex items-center gap-1 shadow">
                <Move className="h-3 w-3" />
                <span>Drag to Place</span>
              </span>
            </div>
          )}
        </button>

        {logoInfo && (
          <button
            type="button"
            onClick={() => setPlacementOpen(true)}
            className="w-full h-8 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Move className="h-3.5 w-3.5" />
            <span>Place Visually on Sample Image...</span>
          </button>
        )}
      </div>

      {/* Quick Corner Jump Grid + Sliders */}
      <div className="space-y-3 pt-1">
        <div className="space-y-1.5">
          <label className="text-[11px] font-medium text-slate-500 dark:text-[#9696a2]">
            Quick Snap
          </label>
          <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20]">
            {QUICK_ANCHORS.map((a) => {
              const active = placement.anchorX === a.ax && placement.anchorY === a.ay;
              return (
                <button
                  key={a.id}
                  type="button"
                  title={a.label}
                  onClick={() =>
                    onChangeConfig({
                      anchor: a.id,
                      anchorX: a.ax,
                      anchorY: a.ay,
                      offsetXPercent: a.ax === 'center' ? 0 : Math.min(20, placement.offsetXPercent || 3),
                      offsetYPercent: a.ay === 'center' ? 0 : Math.min(20, placement.offsetYPercent || 2),
                    })
                  }
                  className={cn(
                    'h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer',
                    active
                      ? 'bg-[#141416] dark:bg-[#f2f2f6]'
                      : 'bg-white/75 dark:bg-[#2a2a30] hover:bg-white dark:hover:bg-[#34343c]'
                  )}
                >
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      active ? 'bg-white dark:bg-[#141416]' : 'bg-slate-400/70 dark:bg-white/30'
                    )}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-500 dark:text-[#9696a2]">Logo Size</span>
            <span className="tabular-nums font-medium text-[#141416] dark:text-[#f2f2f6]">
              {placement.sizePercent.toFixed(1)}%
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={60}
            step={0.5}
            value={placement.sizePercent}
            onChange={(e) => onChangeConfig({ sizePercent: Number(e.target.value) })}
            className="w-full accent-[#141416] dark:accent-[#8f74c9] cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-500 dark:text-[#9696a2]">Opacity</span>
            <span className="tabular-nums font-medium text-[#141416] dark:text-[#f2f2f6]">
              {placement.opacity}%
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            value={placement.opacity}
            onChange={(e) => onChangeConfig({ opacity: Number(e.target.value) })}
            className="w-full accent-[#141416] dark:accent-[#8f74c9] cursor-pointer"
          />
        </div>
      </div>

      {placementOpen && logoInfo && (
        <RecipeLogoPlacementModal
          mode="edit"
          logo={logoInfo}
          initialPlacement={placement}
          onCancel={() => setPlacementOpen(false)}
          onConfirm={({ placement: next }) => {
            onChangeConfig({
              anchorX: next.anchorX,
              anchorY: next.anchorY,
              offsetXPercent: next.offsetXPercent,
              offsetYPercent: next.offsetYPercent,
              sizePercent: next.sizePercent,
              opacity: next.opacity,
            });
            setPlacementOpen(false);
          }}
        />
      )}
    </div>
  );
};
