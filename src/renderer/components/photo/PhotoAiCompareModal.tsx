import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronsLeftRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PhotoAiComparePreview {
  kind: 'upscale' | 'rembg';
  title: string;
  subtitle: string;
  beforeUrl: string;
  afterUrl: string;
  beforeWidth: number;
  beforeHeight: number;
  afterWidth: number;
  afterHeight: number;
  showCheckerboard?: boolean;
}

interface PhotoAiCompareModalProps {
  preview: PhotoAiComparePreview;
  applying?: boolean;
  onApply: () => void;
  onDiscard: () => void;
}

/** Topaz-style interactive Before/After split-slider comparison overlay with zoom & pan. */
export const PhotoAiCompareModal: React.FC<PhotoAiCompareModalProps> = ({
  preview,
  applying = false,
  onApply,
  onDiscard,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [fitScale, setFitScale] = useState(1);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [draggingPan, setDraggingPan] = useState(false);
  const panOriginRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(
    null
  );

  // Compute initial fit scale based on stage size & output dimensions
  const computeFit = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const pad = 44;
    const availW = Math.max(120, el.clientWidth - pad * 2);
    const availH = Math.max(120, el.clientHeight - pad * 2);
    const s = Math.min(availW / Math.max(1, preview.afterWidth), availH / Math.max(1, preview.afterHeight));
    setFitScale(s);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [preview.afterWidth, preview.afterHeight]);

  useEffect(() => {
    computeFit();
    const onResize = () => computeFit();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [computeFit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !applying) {
        e.preventDefault();
        onDiscard();
      } else if (e.key === 'Enter' && !applying) {
        e.preventDefault();
        onApply();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applying, onApply, onDiscard]);

  // Global pointer tracking for silky split-slider dragging and panning
  useEffect(() => {
    if (!draggingSplit && !draggingPan) return;
    const onMove = (e: PointerEvent) => {
      if (draggingSplit && stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        const pct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
        setSplitPct(Math.max(1, Math.min(99, pct)));
      } else if (draggingPan && panOriginRef.current) {
        const dx = e.clientX - panOriginRef.current.startX;
        const dy = e.clientY - panOriginRef.current.startY;
        setPan({ x: panOriginRef.current.panX + dx, y: panOriginRef.current.panY + dy });
      }
    };
    const onUp = () => {
      setDraggingSplit(false);
      setDraggingPan(false);
      panOriginRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingSplit, draggingPan]);

  const setPixelZoom = (actualScale: number) => {
    const relative = actualScale / Math.max(0.01, fitScale);
    setZoom(Math.max(0.25, Math.min(16, relative)));
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    setZoom((z) => Math.max(0.25, Math.min(24, z * factor)));
  };

  const baseW = Math.max(1, Math.round(preview.afterWidth * fitScale));
  const baseH = Math.max(1, Math.round(preview.afterHeight * fitScale));
  const actualPct = Math.round(fitScale * zoom * 100);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      className="fixed inset-0 z-[85] bg-[#141416]/96 backdrop-blur-[3px] flex flex-col p-[6px] gap-[6px]"
    >
      {/* Top Comparison Header */}
      <header className="h-[46px] shrink-0 bg-[#242427] rounded-[13px] px-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-[13px] font-medium text-[#f4f4f7] truncate">{preview.title}</span>
          <span className="text-[11.5px] text-[#9898a6] photo-tabular truncate">
            {preview.subtitle}
          </span>
        </div>

        {/* Zoom Controls */}
        <div className="inline-flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={computeFit}
            className={cn(
              'h-[28px] px-2.5 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer',
              Math.abs(zoom - 1) < 0.04
                ? 'bg-[#3c3c45] text-white'
                : 'bg-[#303036] text-[#d2d2dc] hover:text-white hover:bg-[#3a3a42]'
            )}
          >
            Fit
          </button>
          {[1, 2, 4].map((mult) => {
            const label = `${mult * 100}%`;
            const isClose = Math.abs(actualPct - mult * 100) <= 4;
            return (
              <button
                key={mult}
                type="button"
                onClick={() => setPixelZoom(mult)}
                className={cn(
                  'h-[28px] px-2.5 rounded-full text-[11.5px] font-medium photo-tabular transition-colors cursor-pointer',
                  isClose
                    ? 'bg-[#3c3c45] text-white'
                    : 'bg-[#303036] text-[#d2d2dc] hover:text-white hover:bg-[#3a3a42]'
                )}
              >
                {label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.25, z * 0.8))}
            title="Zoom Out"
            className="h-[28px] w-[28px] rounded-full inline-flex items-center justify-center bg-[#303036] hover:bg-[#3a3a42] text-[#d2d2dc] hover:text-white cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(24, z * 1.25))}
            title="Zoom In"
            className="h-[28px] w-[28px] rounded-full inline-flex items-center justify-center bg-[#303036] hover:bg-[#3a3a42] text-[#d2d2dc] hover:text-white cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] text-[#92929e] photo-tabular pl-1.5 min-w-[44px] text-right">
            {actualPct}%
          </span>
        </div>

        {/* Finalize Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={applying}
            onClick={onDiscard}
            className="h-[30px] px-3.5 rounded-full bg-[#323238] hover:bg-[#3e3e46] disabled:opacity-45 text-[#e4e4ec] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Discard</span>
          </button>
          <button
            type="button"
            disabled={applying}
            onClick={onApply}
            className="h-[30px] px-4 rounded-full bg-[#624e94] hover:bg-[#705ba4] disabled:opacity-45 text-white text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{applying ? 'Applying...' : 'Apply Final'}</span>
          </button>
        </div>
      </header>

      {/* Interactive Split-View Stage */}
      <div
        ref={stageRef}
        onWheel={handleWheel}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          setDraggingPan(true);
          panOriginRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
        }}
        className={cn(
          'flex-1 min-h-0 relative rounded-[14px] bg-[#1b1b1e] overflow-hidden select-none',
          draggingPan ? 'cursor-grabbing' : 'cursor-grab'
        )}
      >
        {/* AFTER layer (Right side — full stage base) */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
        >
          <div
            style={{
              width: baseW,
              height: baseH,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
              backgroundImage: preview.showCheckerboard
                ? 'linear-gradient(45deg, #2a2a30 25%, transparent 25%), linear-gradient(-45deg, #2a2a30 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2a2a30 75%), linear-gradient(-45deg, transparent 75%, #2a2a30 75%)'
                : undefined,
              backgroundSize: preview.showCheckerboard ? '18px 18px' : undefined,
              backgroundPosition: preview.showCheckerboard
                ? '0 0, 0 9px, 9px -9px, -9px 0px'
                : undefined,
              backgroundColor: preview.showCheckerboard ? '#1f1f24' : undefined,
            }}
            className="shadow-[0_14px_48px_rgba(0,0,0,0.55)]"
          >
            <img
              src={preview.afterUrl}
              alt="After AI"
              draggable={false}
              className="w-full h-full object-fill block"
            />
          </div>
        </div>

        {/* BEFORE layer (Left side — clipped cleanly at splitPct) */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          <div
            style={{
              width: baseW,
              height: baseH,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
            className="shadow-[0_14px_48px_rgba(0,0,0,0.55)]"
          >
            <img
              src={preview.beforeUrl}
              alt="Before AI"
              draggable={false}
              className="w-full h-full object-fill block"
            />
          </div>
        </div>

        {/* Corner Before / After labels */}
        <div className="pointer-events-none absolute top-3.5 left-4 px-2.5 py-1 rounded-[7px] bg-[#16161a]/82 text-[11px] font-medium text-[#e4e4ec] photo-tabular">
          Before · {preview.beforeWidth} × {preview.beforeHeight}
        </div>
        <div className="pointer-events-none absolute top-3.5 right-4 px-2.5 py-1 rounded-[7px] bg-[#16161a]/82 text-[11px] font-medium text-[#e4e4ec] photo-tabular">
          After · {preview.afterWidth} × {preview.afterHeight}
        </div>

        {/* Draggable Split Divider Line + Handle */}
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            setDraggingSplit(true);
          }}
          style={{ left: `${splitPct}%` }}
          className="absolute top-0 bottom-0 -translate-x-1/2 w-[28px] cursor-ew-resize flex items-center justify-center z-20 group"
        >
          <div className="w-[1.5px] h-full bg-white/85 shadow-[0_0_8px_rgba(0,0,0,0.8)]" />
          <div
            className={cn(
              'absolute w-[34px] h-[34px] rounded-full bg-[#242429]/95 text-white flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.65)] transition-transform',
              draggingSplit ? 'scale-105 bg-[#624e94]' : 'group-hover:scale-105'
            )}
          >
            <ChevronsLeftRight className="w-4 h-4" />
          </div>
        </div>

        {/* Bottom hint */}
        <div className="pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#16161a]/82 text-[11px] text-[#a0a0ac]">
          Drag divider to compare · Scroll to zoom · Drag image to pan · Enter to Apply · Esc to Discard
        </div>
      </div>
    </motion.div>
  );
};
