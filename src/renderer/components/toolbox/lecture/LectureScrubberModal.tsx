import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface LectureScrubberModalProps {
  videoPath: string;
  durationSec: number;
  initialSec: number;
  editingSlideId: string | null;
  markerTimestamps: number[];
  onReplaceSlide: (slideId: string, timestampSec: number) => Promise<void>;
  onAddPageAtTimestamp: (timestampSec: number) => Promise<number>;
  onClose: () => void;
}

function formatTs(sec: number): string {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const LectureScrubberModal: React.FC<LectureScrubberModalProps> = ({
  videoPath,
  durationSec,
  initialSec,
  editingSlideId,
  markerTimestamps,
  onReplaceSlide,
  onAddPageAtTimestamp,
  onClose,
}) => {
  const maxSec = Math.max(1, durationSec || initialSec + 60);
  const [currentSec, setCurrentSec] = useState(Math.min(maxSec, Math.max(0, initialSec)));
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [flashNotice, setFlashNotice] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  const loadFrame = useCallback(
    async (ts: number) => {
      const clamped = Math.min(maxSec, Math.max(0, Math.round(ts * 10) / 10));
      setCurrentSec(clamped);
      const myReq = ++reqIdRef.current;
      setLoading(true);
      try {
        const url = await window.solsticeAPI?.toolboxPreviewVideoFrame?.(videoPath, clamped);
        if (myReq === reqIdRef.current && url) {
          setFrameUrl(url);
        }
      } finally {
        if (myReq === reqIdRef.current) {
          setLoading(false);
        }
      }
    },
    [maxSec, videoPath]
  );

  useEffect(() => {
    void loadFrame(initialSec);
  }, [initialSec, loadFrame]);

  const jumpMarker = useCallback(
    (dir: -1 | 1) => {
      if (markerTimestamps.length === 0) return;
      if (dir > 0) {
        const next = markerTimestamps.find((t) => t > currentSec + 1.5);
        if (next !== undefined) void loadFrame(next);
      } else {
        const prev = [...markerTimestamps].reverse().find((t) => t < currentSec - 1.5);
        if (prev !== undefined) void loadFrame(prev);
      }
    },
    [currentSec, loadFrame, markerTimestamps]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void loadFrame(currentSec - (e.shiftKey ? 15 : 3));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        void loadFrame(currentSec + (e.shiftKey ? 15 : 3));
      } else if (e.key === '[') {
        jumpMarker(-1);
      } else if (e.key === ']') {
        jumpMarker(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentSec, jumpMarker, loadFrame, onClose]);

  const handleReplace = async () => {
    if (!editingSlideId || saving) return;
    setSaving(true);
    try {
      await onReplaceSlide(editingSlideId, currentSec);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleAddExtra = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const pageNum = await onAddPageAtTimestamp(currentSec);
      setFlashNotice(`Added as Page ${pageNum}`);
      window.setTimeout(() => setFlashNotice(null), 1800);
    } finally {
      setSaving(false);
    }
  };

  const stepBtnCls =
    'h-8 px-2.5 rounded-lg bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] text-[11.5px] font-medium text-on-surface tabular-nums transition-colors cursor-pointer';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-5"
      onClick={onClose}
    >
      <div
        className="relative max-w-5xl w-full max-h-[92vh] rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.08] dark:border-transparent shadow-[0_24px_70px_rgba(15,23,42,0.3)] dark:shadow-[0_28px_80px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <p className="text-xs font-semibold text-on-surface">Video Moment Picker</p>
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Arrow keys ±3s · Shift+Arrows ±15s
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video scrubber"
            className="p-1 rounded-lg text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Video Frame Preview Stage */}
        <div className="relative flex-1 min-h-[280px] bg-[#141416]/[0.03] dark:bg-[#141416] flex items-center justify-center p-4 overflow-hidden">
          {frameUrl ? (
            <img
              src={frameUrl}
              alt={`Video at ${formatTs(currentSec)}`}
              className={cn(
                'max-w-full max-h-[56vh] rounded-xl shadow-[0_6px_24px_rgba(15,23,42,0.12)] object-contain transition-opacity',
                loading && 'opacity-70'
              )}
            />
          ) : (
            <Loader2 className="h-6 w-6 text-slate-400 animate-spin" />
          )}

          {loading && frameUrl && (
            <div className="absolute top-3 right-3 h-7 px-2.5 rounded-lg bg-white/90 dark:bg-[#252529]/95 shadow-sm inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Seeking...</span>
            </div>
          )}

          {flashNotice && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 h-8 px-3.5 rounded-xl bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 shadow-lg">
              <Check className="h-3.5 w-3.5" />
              <span>{flashNotice}</span>
            </div>
          )}
        </div>

        {/* Interactive Timeline + Stepper + Capture Actions */}
        <div className="px-5 py-4 border-t border-slate-900/[0.06] dark:border-white/[0.06] bg-white dark:bg-[#252529] space-y-3.5">
          {/* Timeline bar with detected board-change markers */}
          <div className="space-y-1.5">
            <div className="relative flex items-center">
              <input
                type="range"
                min={0}
                max={Math.floor(maxSec)}
                step={1}
                value={Math.round(currentSec)}
                onChange={(e) => void loadFrame(Number(e.target.value))}
                className="w-full accent-[#141416] dark:accent-[#6dc4a6] cursor-pointer h-1.5"
              />
            </div>

            {markerTimestamps.length > 0 && (
              <div className="relative h-2 w-full">
                {markerTimestamps.map((t, idx) => (
                  <button
                    key={`${t}-${idx}`}
                    type="button"
                    title={`Jump to detected moment (${formatTs(t)})`}
                    onClick={() => void loadFrame(t)}
                    style={{ left: `${Math.min(99, Math.max(0.5, (t / maxSec) * 100))}%` }}
                    className="absolute top-0.5 -translate-x-1/2 h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-white/25 hover:bg-[#141416] dark:hover:bg-white hover:scale-150 transition-all cursor-pointer"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Step buttons + Marker hops */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {markerTimestamps.length > 0 && (
                <button
                  type="button"
                  onClick={() => jumpMarker(-1)}
                  title="Previous detected board ([)"
                  className={cn(stepBtnCls, 'inline-flex items-center gap-1')}
                >
                  <SkipBack className="h-3 w-3" />
                  <span>Prev</span>
                </button>
              )}
              <button type="button" onClick={() => void loadFrame(currentSec - 30)} className={stepBtnCls}>
                -30s
              </button>
              <button type="button" onClick={() => void loadFrame(currentSec - 10)} className={stepBtnCls}>
                -10s
              </button>
              <button type="button" onClick={() => void loadFrame(currentSec - 3)} className={stepBtnCls}>
                <ChevronLeft className="h-3 w-3 inline -mr-0.5" />3s
              </button>
              <button type="button" onClick={() => void loadFrame(currentSec - 1)} className={stepBtnCls}>
                -1s
              </button>

              <span className="px-2.5 text-xs font-semibold text-on-surface tabular-nums">
                {formatTs(currentSec)} <span className="text-slate-400 dark:text-slate-500 font-normal">/ {formatTs(maxSec)}</span>
              </span>

              <button type="button" onClick={() => void loadFrame(currentSec + 1)} className={stepBtnCls}>
                +1s
              </button>
              <button type="button" onClick={() => void loadFrame(currentSec + 3)} className={stepBtnCls}>
                +3s<ChevronRight className="h-3 w-3 inline -ml-0.5" />
              </button>
              <button type="button" onClick={() => void loadFrame(currentSec + 10)} className={stepBtnCls}>
                +10s
              </button>
              <button type="button" onClick={() => void loadFrame(currentSec + 30)} className={stepBtnCls}>
                +30s
              </button>
              {markerTimestamps.length > 0 && (
                <button
                  type="button"
                  onClick={() => jumpMarker(1)}
                  title="Next detected board (])"
                  className={cn(stepBtnCls, 'inline-flex items-center gap-1')}
                >
                  <span>Next</span>
                  <SkipForward className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Capture / Replace buttons */}
            <div className="flex items-center gap-2 ml-auto">
              {editingSlideId ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleAddExtra}
                    className="h-9 px-3.5 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] hover:bg-slate-900/[0.06] dark:hover:bg-[#383842] disabled:opacity-40 text-on-surface text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Extra Page</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleReplace}
                    className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white disabled:opacity-40 text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Use This Frame</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleAddExtra}
                  className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white disabled:opacity-40 text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  <span>Snap Page for PDF</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
