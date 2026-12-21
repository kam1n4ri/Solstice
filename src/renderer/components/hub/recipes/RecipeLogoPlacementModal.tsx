import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ImagePlus, Play, X } from 'lucide-react';
import {
  RecipeLogoInfo,
  RecipeSampleImageInfo,
  StampLogoPlacement,
} from '@shared/types/recipes';
import {
  computeLogoBoxPx,
  describePlacement,
  placementFromBoxPx,
} from './logoPlacementGeometry';
import { cn } from '@/lib/utils';

interface RecipeLogoPlacementModalProps {
  mode: 'edit' | 'run';
  logo: RecipeLogoInfo;
  initialPlacement: StampLogoPlacement;
  initialSample?: RecipeSampleImageInfo | null;
  onCancel: () => void;
  onConfirm: (opts: {
    placement: StampLogoPlacement;
    saveToRecipe: boolean;
    dontAskAgain: boolean;
  }) => void;
}

type FramePreset = 'portrait' | 'landscape' | 'square';
type HandleKind = 'move' | 'nw' | 'ne' | 'sw' | 'se';

export const RecipeLogoPlacementModal: React.FC<RecipeLogoPlacementModalProps> = ({
  mode,
  logo,
  initialPlacement,
  initialSample = null,
  onCancel,
  onConfirm,
}) => {
  const [placement, setPlacement] = useState<StampLogoPlacement>(initialPlacement);
  const [sample, setSample] = useState<RecipeSampleImageInfo | null>(initialSample);
  const [framePreset, setFramePreset] = useState<FramePreset>('portrait');
  const [saveToRecipe, setSaveToRecipe] = useState(true);
  const [dontAskAgain, setDontAskAgain] = useState(false);
  const [frameSize, setFrameSize] = useState({ w: 400, h: 600 });
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    kind: HandleKind;
    startClientX: number;
    startClientY: number;
    origBox: { x: number; y: number; drawW: number; drawH: number };
    origSizePercent: number;
  } | null>(null);

  const aspectW = sample ? sample.width : framePreset === 'portrait' ? 2 : framePreset === 'landscape' ? 3 : 1;
  const aspectH = sample ? sample.height : framePreset === 'portrait' ? 3 : framePreset === 'landscape' ? 2 : 1;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 10 && r.height > 10) {
        setFrameSize({ w: r.width, h: r.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sample?.previewDataUrl, framePreset]);

  // Arrow-key micro-nudge (0.2% per press, 1% with Shift) & Escape to close
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
        return;
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const stepPct = e.shiftKey ? 1.0 : 0.2;
      setPlacement((cur) => {
        const box = computeLogoBoxPx(frameSize.w, frameSize.h, logo.width, logo.height, cur);
        const stepPx = (Math.min(frameSize.w, frameSize.h) * stepPct) / 100;
        let nx = box.x;
        let ny = box.y;
        if (e.key === 'ArrowLeft') nx -= stepPx;
        if (e.key === 'ArrowRight') nx += stepPx;
        if (e.key === 'ArrowUp') ny -= stepPx;
        if (e.key === 'ArrowDown') ny += stepPx;
        return placementFromBoxPx(
          frameSize.w,
          frameSize.h,
          nx,
          ny,
          box.drawW,
          box.drawH,
          cur.sizePercent,
          cur.opacity,
          false
        );
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [frameSize, logo.width, logo.height, onCancel]);

  const box = computeLogoBoxPx(frameSize.w, frameSize.h, logo.width, logo.height, placement);

  const beginDrag = (kind: HandleKind, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragRef.current = {
      kind,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origBox: { ...box },
      origSizePercent: placement.sizePercent,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startClientX;
    const dy = e.clientY - d.startClientY;

    if (d.kind === 'move') {
      const next = placementFromBoxPx(
        frameSize.w,
        frameSize.h,
        d.origBox.x + dx,
        d.origBox.y + dy,
        d.origBox.drawW,
        d.origBox.drawH,
        placement.sizePercent,
        placement.opacity,
        !e.altKey
      );
      setPlacement(next);
      return;
    }

    // Corner resize: keep opposite corner anchored while resizing proportionally
    const shortEdge = Math.min(frameSize.w, frameSize.h);
    const signX = d.kind === 'ne' || d.kind === 'se' ? 1 : -1;
    const signY = d.kind === 'sw' || d.kind === 'se' ? 1 : -1;
    const deltaAlong =
      d.origBox.drawW >= d.origBox.drawH
        ? signX * dx
        : signY * dy;
    const origLong = Math.max(d.origBox.drawW, d.origBox.drawH);
    const nextLong = Math.max(12, origLong + deltaAlong);
    const nextSizePct = Math.min(70, Math.max(2, (nextLong / shortEdge) * 100));

    const ratio = nextLong / Math.max(1, origLong);
    const nextW = Math.min(frameSize.w, d.origBox.drawW * ratio);
    const nextH = Math.min(frameSize.h, d.origBox.drawH * ratio);

    const nextX = signX > 0 ? d.origBox.x : d.origBox.x + (d.origBox.drawW - nextW);
    const nextY = signY > 0 ? d.origBox.y : d.origBox.y + (d.origBox.drawH - nextH);

    const next = placementFromBoxPx(
      frameSize.w,
      frameSize.h,
      nextX,
      nextY,
      nextW,
      nextH,
      nextSizePct,
      placement.opacity,
      false
    );
    setPlacement(next);
  };

  const endDrag = () => {
    dragRef.current = null;
    setIsDragging(false);
  };

  const handleLoadSample = async () => {
    const picked = await window.solsticeAPI?.recipesPickSampleImage?.();
    if (picked) setSample(picked);
  };

  const totalCount = sample?.imageCount ?? 1;
  const confirmLabel =
    mode === 'run'
      ? totalCount > 1
        ? `Apply to All ${totalCount} Images`
        : 'Apply & Run'
      : 'Save Position';

  const modalContent = (
    <div
      className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-[3px] flex items-center justify-center p-5 select-none"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[920px] max-h-[92vh] rounded-2xl bg-white dark:bg-[#1e1e22] shadow-[0_24px_70px_rgba(0,0,0,0.45)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-semibold text-[#141416] dark:text-[#f2f2f6] truncate">
              {mode === 'run'
                ? totalCount > 1
                  ? `Position Logo on Image 1 of ${totalCount}`
                  : 'Position Logo Before Running'
                : 'Visual Logo Placement'}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-[#9696a2] mt-0.5 truncate">
              {sample
                ? `${sample.fileName} (${sample.width} × ${sample.height}) · Drag to place, drag a corner to resize, arrow keys to nudge`
                : 'Drag logo to place, drag any corner to resize, or load a sample photo for exact alignment'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mode === 'edit' && (
              <button
                type="button"
                onClick={() => void handleLoadSample()}
                className="h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#2a2a31] hover:bg-slate-900/[0.06] dark:hover:bg-[#34343d] text-xs font-medium text-[#141416] dark:text-[#f2f2f6] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{sample ? 'Change Sample' : 'Load Sample Image'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close placement modal"
              className="h-8 w-8 rounded-xl hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] text-slate-400 hover:text-[#141416] dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Interactive Stage */}
        <div className="flex-1 min-h-[340px] bg-[#eef1f6] dark:bg-[#141416] p-6 flex flex-col items-center justify-center overflow-hidden gap-3">
          {!sample && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/80 dark:bg-[#252529]">
              {(
                [
                  ['portrait', 'Portrait 2:3'],
                  ['landscape', 'Landscape 3:2'],
                  ['square', 'Square 1:1'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFramePreset(id)}
                  className={cn(
                    'h-7 px-2.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors',
                    framePreset === id
                      ? 'bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416]'
                      : 'text-slate-500 dark:text-[#9696a2] hover:text-[#141416] dark:hover:text-white'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          <div
            ref={stageRef}
            className="relative shadow-[0_12px_40px_rgba(0,0,0,0.32)] overflow-hidden bg-[#d8dfe9] dark:bg-[#23242a]"
            style={{
              aspectRatio: `${aspectW} / ${aspectH}`,
              height: aspectH >= aspectW ? 'min(58vh, 560px)' : 'auto',
              width: aspectW > aspectH ? 'min(82vw, 760px)' : 'auto',
              maxWidth: '100%',
              maxHeight: '58vh',
            }}
          >
            {sample && (
              <img
                src={sample.previewDataUrl}
                alt={sample.fileName}
                draggable={false}
                className="w-full h-full object-fill pointer-events-none block"
              />
            )}

            {/* Subtle magnetic center guides while dragging */}
            {isDragging && placement.anchorX === 'center' && (
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/75 shadow-[0_0_4px_rgba(0,0,0,0.7)] pointer-events-none" />
            )}
            {isDragging && placement.anchorY === 'center' && (
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/75 shadow-[0_0_4px_rgba(0,0,0,0.7)] pointer-events-none" />
            )}

            {/* Draggable & Resizable Logo */}
            <div
              onPointerDown={(e) => beginDrag('move', e)}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={{
                left: box.x,
                top: box.y,
                width: box.drawW,
                height: box.drawH,
              }}
              className="absolute cursor-move ring-1 ring-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.55)]"
            >
              <img
                src={logo.previewDataUrl}
                alt={logo.fileName}
                draggable={false}
                className="w-full h-full object-contain pointer-events-none block"
                style={{ opacity: placement.opacity / 100 }}
              />

              {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                <div
                  key={corner}
                  onPointerDown={(e) => beginDrag(corner, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className={cn(
                    'absolute h-3 w-3 rounded-full bg-white ring-1 ring-black/60 shadow-sm',
                    corner === 'nw' && '-top-1.5 -left-1.5 cursor-nwse-resize',
                    corner === 'ne' && '-top-1.5 -right-1.5 cursor-nesw-resize',
                    corner === 'sw' && '-bottom-1.5 -left-1.5 cursor-nesw-resize',
                    corner === 'se' && '-bottom-1.5 -right-1.5 cursor-nwse-resize'
                  )}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Controls Footer */}
        <div className="px-5 py-3.5 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white dark:bg-[#232328] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="text-[11px] font-medium tabular-nums text-slate-600 dark:text-[#c8c8d4]">
              {describePlacement(placement)}
            </span>

            <label className="inline-flex items-center gap-2 text-[11px] text-slate-500 dark:text-[#9696a2]">
              <span>Opacity</span>
              <input
                type="range"
                min={10}
                max={100}
                value={placement.opacity}
                onChange={(e) =>
                  setPlacement((cur) => ({ ...cur, opacity: Number(e.target.value) }))
                }
                className="w-24 accent-[#141416] dark:accent-[#8f74c9] cursor-pointer"
              />
              <span className="tabular-nums w-8 text-[#141416] dark:text-[#f2f2f6]">
                {placement.opacity}%
              </span>
            </label>

            {mode === 'run' && (
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-[#c8c8d4] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToRecipe}
                    onChange={(e) => setSaveToRecipe(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#141416] dark:accent-[#8f74c9]"
                  />
                  <span>Remember spot</span>
                </label>
                {saveToRecipe && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-[#9696a2] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dontAskAgain}
                      onChange={(e) => setDontAskAgain(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#141416] dark:accent-[#8f74c9]"
                    />
                    <span>Don't ask next time</span>
                  </label>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onCancel}
              className="h-9 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e36] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-xs font-medium text-[#141416] dark:text-[#e4e4ec] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  placement,
                  saveToRecipe: mode === 'edit' ? true : saveToRecipe,
                  dontAskAgain: mode === 'run' ? dontAskAgain : false,
                })
              }
              className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {mode === 'run' ? (
                <Play className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
};
