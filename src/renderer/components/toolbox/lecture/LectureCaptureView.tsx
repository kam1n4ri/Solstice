import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  BuildLecturePdfResult,
  DetectedLectureSlide,
  LectureProgressEvent,
  VideoMetaInfo,
} from '@shared/types/toolbox';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import { cn } from '@/lib/utils';
import { LectureDropStage } from './LectureDropStage';
import { LecturePdfDock } from './LecturePdfDock';
import { LectureResultCard } from './LectureResultCard';
import { LectureSlideCard } from './LectureSlideCard';
import { LectureScrubberModal } from './LectureScrubberModal';

interface LectureCaptureViewProps {
  onBack: () => void;
}

function parseTimeToSec(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parts = trimmed.split(':').map((p) => Number(p.trim()));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export const LectureCaptureView: React.FC<LectureCaptureViewProps> = ({ onBack }) => {
  const [video, setVideo] = useState<VideoMetaInfo | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState<LectureProgressEvent | null>(null);

  const [sensitivity, setSensitivity] = useState<'low' | 'balanced' | 'high'>('balanced');
  const [intervalSec, setIntervalSec] = useState(2);
  const [startInput, setStartInput] = useState('');
  const [endInput, setEndInput] = useState('');

  const [sessionDir, setSessionDir] = useState<string | null>(null);
  const [nudgingSlideId, setNudgingSlideId] = useState<string | null>(null);
  const [slides, setSlides] = useState<DetectedLectureSlide[]>([]);
  const [selectedMap, setSelectedMap] = useState<Record<string, boolean>>({});
  const [viewFilter, setViewFilter] = useState<'all' | 'selected'>('all');

  const [outputName, setOutputName] = useState('Lecture Notes');
  const [fitMode, setFitMode] = useState<'original' | 'a4-contain'>('original');
  const [makeSearchable, setMakeSearchable] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [buildResult, setBuildResult] = useState<BuildLecturePdfResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [scrubber, setScrubber] = useState<{
    initialSec: number;
    editingSlideId: string | null;
  } | null>(null);

  useEffect(() => {
    const unsub = window.solsticeAPI?.onLectureCaptureProgress?.((ev) => setProgress(ev));
    return () => unsub?.();
  }, []);

  const loadVideoPath = async (filePath: string) => {
    setErrorMsg(null);
    setSlides([]);
    setSelectedMap({});
    setSessionDir(null);
    setBuildResult(null);
    try {
      const info = await window.solsticeAPI?.toolboxProbeVideo?.(filePath);
      if (info) {
        setVideo(info);
        const stem = info.fileName.replace(/\.[^.]+$/, '') || 'Lecture Notes';
        setOutputName(`${stem} Slides`);
      }
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  useTauriFileDrop({
    enabled: !isScanning && !isBuilding && slides.length === 0,
    onDropPaths: (paths) => {
      const vid = paths.find((p) => /\.(mp4|mkv|mov|webm|avi|m4v)$/i.test(p));
      if (vid) void loadVideoPath(vid);
      else setErrorMsg('Drop a video file (MP4, MKV, MOV, WebM, or AVI).');
    },
    onDragChange: setIsDragging,
  });

  const handlePickVideo = async () => {
    const picked = await window.solsticeAPI?.toolboxPickVideo?.();
    if (picked) await loadVideoPath(picked);
  };

  const handleStartScan = async () => {
    if (!video || isScanning) return;
    setErrorMsg(null);
    setIsScanning(true);
    setViewFilter('all');
    setProgress({ stage: 'scan', detail: 'Starting scan...', percent: 6 });
    try {
      const res = await window.solsticeAPI?.toolboxExtractLectureSlides?.({
        videoPath: video.filePath,
        intervalSec,
        sensitivity,
        startSec: parseTimeToSec(startInput),
        endSec: parseTimeToSec(endInput),
      });
      if (!res) return;
      if (!res.success || res.slides.length === 0) {
        setErrorMsg(res.error || 'No potential pages were found in this video.');
        return;
      }
      setSessionDir(res.sessionDir ?? null);
      setSlides(res.slides);
      // Start unselected so the user simply clicks the best, cleanest pages they want!
      setSelectedMap({});
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setIsScanning(false);
    }
  };

  // Compute live PDF page numbers in chronological order for all picked slides
  const pageNumberById = useMemo(() => {
    const map: Record<string, number> = {};
    let num = 1;
    for (const s of slides) {
      if (selectedMap[s.id]) {
        map[s.id] = num++;
      }
    }
    return map;
  }, [slides, selectedMap]);

  const selectedPaths = useMemo(
    () => slides.filter((s) => selectedMap[s.id]).map((s) => s.imagePath),
    [slides, selectedMap]
  );

  const visibleSlides = useMemo(
    () => (viewFilter === 'selected' ? slides.filter((s) => selectedMap[s.id]) : slides),
    [slides, selectedMap, viewFilter]
  );

  const handleNudgeSlide = async (slide: DetectedLectureSlide, deltaSec: number) => {
    if (!video || nudgingSlideId) return;
    const maxSec = video.durationSec > 0 ? video.durationSec - 0.5 : slide.timestampSec + 60;
    const targetSec = Math.max(0, Math.min(maxSec, slide.timestampSec + deltaSec));
    setNudgingSlideId(slide.id);
    try {
      const res = await window.solsticeAPI?.toolboxNudgeSlideFrame?.(
        video.filePath,
        sessionDir,
        targetSec
      );
      if (!res) return;
      if (!sessionDir) setSessionDir(res.sessionDir);
      setSlides((prev) =>
        prev.map((s) =>
          s.id === slide.id
            ? {
                ...s,
                timestampSec: res.timestampSec,
                timestampLabel: res.timestampLabel,
                imagePath: res.path,
                previewDataUrl: res.previewDataUrl,
              }
            : s
        )
      );
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setNudgingSlideId(null);
    }
  };

  const handleReplaceFromScrubber = async (slideId: string, timestampSec: number) => {
    if (!video) return;
    const res = await window.solsticeAPI?.toolboxNudgeSlideFrame?.(
      video.filePath,
      sessionDir,
      timestampSec
    );
    if (!res) return;
    if (!sessionDir) setSessionDir(res.sessionDir);
    setSlides((prev) =>
      prev.map((s) =>
        s.id === slideId
          ? {
              ...s,
              timestampSec: res.timestampSec,
              timestampLabel: res.timestampLabel,
              imagePath: res.path,
              previewDataUrl: res.previewDataUrl,
            }
          : s
      )
    );
    setSelectedMap((prev) => ({ ...prev, [slideId]: true }));
  };

  const handleAddPageFromScrubber = async (timestampSec: number): Promise<number> => {
    if (!video) return 0;
    const res = await window.solsticeAPI?.toolboxNudgeSlideFrame?.(
      video.filePath,
      sessionDir,
      timestampSec
    );
    if (!res) return selectedPaths.length;
    if (!sessionDir) setSessionDir(res.sessionDir);
    const newId = `snap_${Date.now()}_${Math.round(timestampSec)}`;
    const newSlide: DetectedLectureSlide = {
      id: newId,
      timestampSec: res.timestampSec,
      timestampLabel: res.timestampLabel,
      imagePath: res.path,
      previewDataUrl: res.previewDataUrl,
    };
    const nextSlides = [...slides, newSlide].sort((a, b) => a.timestampSec - b.timestampSec);
    const nextSel = { ...selectedMap, [newId]: true };
    setSlides(nextSlides);
    setSelectedMap(nextSel);
    return nextSlides.filter((s) => nextSel[s.id]).findIndex((s) => s.id === newId) + 1;
  };

  const handleBuildPdf = async () => {
    if (selectedPaths.length === 0 || isBuilding) return;
    setErrorMsg(null);
    setIsBuilding(true);
    try {
      const res = await window.solsticeAPI?.toolboxBuildLecturePdf?.({
        imagePaths: selectedPaths,
        outputName: outputName.trim() || 'Lecture Notes',
        fitMode,
        makeSearchable,
      });
      if (res?.success) setBuildResult(res);
      else setErrorMsg(res?.error || 'Could not build lecture PDF.');
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setIsBuilding(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#f6f8fb] dark:bg-[#1b1b1e]">
      {/* Header */}
      <header className="px-6 py-3.5 bg-white dark:bg-[#1b1b1e] border-b border-slate-900/[0.06] dark:border-white/[0.06] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#252529] hover:bg-slate-900/[0.06] dark:hover:bg-[#2e2e34] text-xs font-medium text-on-surface inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Toolbox</span>
          </button>
          <h1 className="text-[14px] font-semibold text-on-surface truncate">Lecture Capture</h1>
        </div>

        {video && slides.length > 0 && !buildResult && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScrubber({ initialSec: slides[0]?.timestampSec ?? 0, editingSlideId: null })}
              className="h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#252529] hover:bg-slate-900/[0.06] dark:hover:bg-[#2e2e34] text-xs font-medium text-on-surface inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Scrub Video</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSlides([]);
                setSelectedMap({});
              }}
              className="h-8 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#252529] hover:bg-slate-900/[0.06] dark:hover:bg-[#2e2e34] text-xs font-medium text-on-surface inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Rescan</span>
            </button>
          </div>
        )}
      </header>

      {errorMsg && (
        <div className="mx-8 mt-4 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs">
          {errorMsg}
        </div>
      )}

      {buildResult && buildResult.filePath ? (
        <LectureResultCard
          result={buildResult}
          onStartNew={() => {
            setBuildResult(null);
            setSlides([]);
            setSelectedMap({});
            setVideo(null);
          }}
        />
      ) : slides.length === 0 ? (
        <div className="flex-1 overflow-y-auto">
          <LectureDropStage
            video={video}
            isDragging={isDragging}
            isScanning={isScanning}
            progress={progress}
            sensitivity={sensitivity}
            intervalSec={intervalSec}
            startInput={startInput}
            endInput={endInput}
            onChangeSensitivity={setSensitivity}
            onChangeInterval={setIntervalSec}
            onChangeStart={setStartInput}
            onChangeEnd={setEndInput}
            onPickVideo={handlePickVideo}
            onClearVideo={() => setVideo(null)}
            onStartScan={handleStartScan}
            onOpenManualScrubber={() => setScrubber({ initialSec: parseTimeToSec(startInput) ?? 0, editingSlideId: null })}
            onCancelScan={() => void window.solsticeAPI?.toolboxCancelLectureScan?.()}
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 relative">
          <div className="flex-1 overflow-y-auto px-8 pt-5 pb-28">
            <div className="max-w-6xl mx-auto space-y-4">
              {/* Review Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-on-surface">{slides.length} potential pages</span>
                  {' · '}Click the clean pages you want in your PDF, or hit <span className="font-medium text-on-surface">Scrub</span> to fine-tune any moment.
                </p>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center bg-white dark:bg-[#252529] rounded-xl p-0.5 border border-slate-900/[0.06] dark:border-transparent">
                    <button
                      type="button"
                      onClick={() => setViewFilter('all')}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer',
                        viewFilter === 'all'
                          ? 'bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416]'
                          : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
                      )}
                    >
                      All ({slides.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewFilter('selected')}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer',
                        viewFilter === 'selected'
                          ? 'bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416]'
                          : 'text-slate-500 dark:text-slate-400 hover:text-on-surface'
                      )}
                    >
                      Picked ({selectedPaths.length})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const allSelected = selectedPaths.length === slides.length;
                      const next: Record<string, boolean> = {};
                      if (!allSelected) slides.forEach((s) => (next[s.id] = true));
                      setSelectedMap(next);
                    }}
                    className="h-7 px-2.5 rounded-lg text-[11.5px] font-medium text-slate-600 dark:text-slate-300 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
                  >
                    {selectedPaths.length === slides.length ? 'Clear All' : 'Select All'}
                  </button>
                </div>
              </div>

              {visibleSlides.length === 0 ? (
                <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent p-10 text-center space-y-2">
                  <p className="text-sm font-medium text-on-surface">No pages picked yet</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Switch back to All and click any slide to add it to your PDF.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleSlides.map((slide) => (
                    <LectureSlideCard
                      key={slide.id}
                      slide={slide}
                      pdfPageNumber={pageNumberById[slide.id] ?? null}
                      isNudging={nudgingSlideId === slide.id}
                      onToggleSelected={() =>
                        setSelectedMap((p) => ({ ...p, [slide.id]: !p[slide.id] }))
                      }
                      onNudge={(delta) => void handleNudgeSlide(slide, delta)}
                      onOpenScrubber={() =>
                        setScrubber({ initialSec: slide.timestampSec, editingSlideId: slide.id })
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <LecturePdfDock
            outputName={outputName}
            pickedCount={selectedPaths.length}
            fitMode={fitMode}
            makeSearchable={makeSearchable}
            isBuilding={isBuilding}
            onChangeOutputName={setOutputName}
            onChangeFitMode={setFitMode}
            onChangeSearchable={setMakeSearchable}
            onBuildPdf={handleBuildPdf}
          />
        </div>
      )}

      {scrubber && video && (
        <LectureScrubberModal
          videoPath={video.filePath}
          durationSec={video.durationSec}
          initialSec={scrubber.initialSec}
          editingSlideId={scrubber.editingSlideId}
          markerTimestamps={slides.map((s) => s.timestampSec)}
          onReplaceSlide={handleReplaceFromScrubber}
          onAddPageAtTimestamp={handleAddPageFromScrubber}
          onClose={() => setScrubber(null)}
        />
      )}
    </div>
  );
};
