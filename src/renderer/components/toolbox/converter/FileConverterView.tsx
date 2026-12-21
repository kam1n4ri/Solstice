import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  ConverterFileKind,
  ConvertFileItem,
  FileConvertProgressEvent,
  FileConvertResult,
} from '@shared/types/toolbox';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import { ConverterDropHero } from './ConverterDropHero';
import { ConverterOptionsCard } from './ConverterOptionsCard';
import { ConverterResultCard } from './ConverterResultCard';

interface FileConverterViewProps {
  onBack: () => void;
}

const SAVE_DIR_STORAGE_KEY = 'solstice-toolbox-convert-dir';

function defaultTargetForItems(items: ConvertFileItem[], kind: ConverterFileKind): string {
  if (kind === 'image') {
    const allPng = items.filter((i) => i.kind === 'image').every((i) => i.ext === 'png');
    return allPng ? 'jpg' : 'png';
  }
  if (kind === 'video') return 'mp4';
  return 'mp3';
}

export const FileConverterView: React.FC<FileConverterViewProps> = ({ onBack }) => {
  const [items, setItems] = useState<ConvertFileItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [targetFormat, setTargetFormat] = useState('png');
  const [quality, setQuality] = useState(92);
  const [resizeMode, setResizeMode] = useState<'original' | 'max'>('original');
  const [maxDim, setMaxDim] = useState(2048);
  const [createSubfolder, setCreateSubfolder] = useState(true);
  const [outputDir, setOutputDir] = useState('');
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState<FileConvertProgressEvent | null>(null);
  const [result, setResult] = useState<FileConvertResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(SAVE_DIR_STORAGE_KEY);
    if (saved) {
      setOutputDir(saved);
    } else {
      window.solsticeAPI
        ?.toolboxDefaultDownloadDir?.()
        .then((dir) => {
          if (dir) setOutputDir(dir);
        })
        .catch(() => {});
    }
    const unsub = window.solsticeAPI?.onFileConvertProgress?.((ev) => setProgress(ev));
    return () => unsub?.();
  }, []);

  const ingestPaths = useCallback(async (paths: string[]) => {
    if (!paths.length || !window.solsticeAPI?.toolboxInspectConvertFiles) return;
    setErrorMsg(null);
    setResult(null);
    setIsInspecting(true);
    try {
      const inspected = await window.solsticeAPI.toolboxInspectConvertFiles(paths);
      if (!inspected.length) {
        setErrorMsg('No supported image, video, or audio files were found in that selection.');
        return;
      }
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.path));
        const merged = [...prev, ...inspected.filter((n) => !seen.has(n.path))];
        if (prev.length === 0 && merged.length > 0) {
          setTargetFormat(defaultTargetForItems(merged, merged[0].kind));
        }
        return merged;
      });
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setIsInspecting(false);
    }
  }, []);

  useTauriFileDrop({
    enabled: !isConverting,
    onDropPaths: (dropped) => {
      void ingestPaths(dropped);
    },
    onDragChange: setIsDragging,
  });

  const activeKind: ConverterFileKind = items[0]?.kind ?? 'image';

  const matchingItems = useMemo(() => {
    if (activeKind === 'image') return items.filter((i) => i.kind === 'image');
    const isVideoTarget = ['mp4', 'mkv', 'webm', 'gif'].includes(targetFormat);
    if (isVideoTarget) return items.filter((i) => i.kind === 'video');
    return items.filter((i) => i.kind === 'video' || i.kind === 'audio');
  }, [items, activeKind, targetFormat]);

  const skippedCount = items.length - matchingItems.length;

  const handlePickFiles = async () => {
    const picked = await window.solsticeAPI?.toolboxPickConvertFiles?.();
    if (picked?.length) await ingestPaths(picked);
  };

  const handlePickFolder = async () => {
    const folder = await window.solsticeAPI?.toolboxPickConvertFolder?.();
    if (folder) await ingestPaths([folder]);
  };

  const handlePickOutputDir = async () => {
    const picked = await window.solsticeAPI?.toolboxPickDownloadFolder?.(outputDir);
    if (picked) {
      setOutputDir(picked);
      localStorage.setItem(SAVE_DIR_STORAGE_KEY, picked);
    }
  };

  const handleRemoveItem = (path: string) => {
    setItems((prev) => {
      const next = prev.filter((i) => i.path !== path);
      if (next.length > 0 && next[0].kind !== prev[0]?.kind) {
        setTargetFormat(defaultTargetForItems(next, next[0].kind));
      }
      return next;
    });
  };

  const handleReset = () => {
    setItems([]);
    setResult(null);
    setErrorMsg(null);
    setProgress(null);
  };

  const handleStartConvert = async () => {
    if (!matchingItems.length || isConverting) return;
    const targetDir =
      outputDir || (await window.solsticeAPI?.toolboxDefaultDownloadDir?.()) || '';
    if (!targetDir) return;
    if (!outputDir) setOutputDir(targetDir);

    setErrorMsg(null);
    setResult(null);
    setIsConverting(true);
    setProgress({
      index: 0,
      total: matchingItems.length,
      fileName: '',
      percent: 4,
      detail: 'Preparing conversion...',
    });

    try {
      const res = await window.solsticeAPI?.toolboxRunFileConvert?.({
        inputPaths: matchingItems.map((i) => i.path),
        outputDir: targetDir,
        targetFormat,
        quality,
        maxDim: activeKind === 'image' && resizeMode === 'max' ? Math.max(128, maxDim) : null,
        createSubfolder: matchingItems.length > 1 ? createSubfolder : false,
      });
      if (res?.success) {
        setResult(res);
      } else if (res?.canceled) {
        setErrorMsg('Conversion canceled.');
      } else {
        setErrorMsg(res?.error || 'Could not convert these files.');
      }
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setIsConverting(false);
    }
  };

  const handleCancelConvert = async () => {
    await window.solsticeAPI?.toolboxCancelFileConvert?.();
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#f6f8fb] dark:bg-[#1b1b1e]">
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
          <h1 className="text-[14px] font-semibold text-on-surface truncate">File Converter</h1>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-8 pt-6 pb-12">
        <div className="max-w-3xl mx-auto space-y-5">
          {result ? (
            <ConverterResultCard
              result={result}
              targetFormat={targetFormat}
              onConvertMore={handleReset}
            />
          ) : items.length === 0 ? (
            <ConverterDropHero
              isDragging={isDragging}
              isInspecting={isInspecting}
              outputDir={outputDir}
              errorMsg={errorMsg}
              onPickFiles={() => void handlePickFiles()}
              onPickFolder={() => void handlePickFolder()}
              onPickOutputDir={() => void handlePickOutputDir()}
            />
          ) : (
            <ConverterOptionsCard
              items={items}
              activeKind={activeKind}
              matchingCount={matchingItems.length}
              skippedCount={skippedCount}
              targetFormat={targetFormat}
              quality={quality}
              resizeMode={resizeMode}
              maxDim={maxDim}
              createSubfolder={createSubfolder}
              outputDir={outputDir}
              isConverting={isConverting}
              progress={progress}
              errorMsg={errorMsg}
              onSelectFormat={setTargetFormat}
              onChangeQuality={setQuality}
              onChangeResizeMode={setResizeMode}
              onChangeMaxDim={setMaxDim}
              onToggleSubfolder={setCreateSubfolder}
              onPickOutputDir={() => void handlePickOutputDir()}
              onAddMoreFiles={() => void handlePickFiles()}
              onRemoveItem={handleRemoveItem}
              onClearAll={handleReset}
              onStartConvert={() => void handleStartConvert()}
              onCancelConvert={() => void handleCancelConvert()}
            />
          )}
        </div>
      </div>
    </div>
  );
};
