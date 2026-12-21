import React, { useState, useCallback, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Upload, X } from 'lucide-react';
import { WatermarkOptions, WATERMARK_PRESETS } from './PdfWatermarkTypes';
import { buildScaledImageThumbnail } from '../convert/pdfImagePreviewHelper';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import { cn } from '@/lib/utils';

interface PdfWatermarkContentOptionsProps {
  options: WatermarkOptions;
  onChangeOptions: (updater: (prev: WatermarkOptions) => WatermarkOptions) => void;
}

/** Monochrome Text preset input or Image stamp uploader for Watermark PDF. */
export const PdfWatermarkContentOptions: React.FC<PdfWatermarkContentOptionsProps> = ({
  options,
  onChangeOptions,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    return () => {
      if (options.imageDataUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(options.imageDataUrl);
      }
    };
  }, [options.imageDataUrl]);

  const applyImageBytes = useCallback(
    async (bytes: Uint8Array, fileName: string, filePath?: string) => {
      const lower = fileName.toLowerCase();
      const mime = lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
      const dataUrl = await buildScaledImageThumbnail(
        new Blob([bytes.buffer as ArrayBuffer], { type: mime })
      );
      onChangeOptions((prev) => ({
        ...prev,
        imagePath: filePath,
        imageData: filePath ? undefined : bytes,
        imageFileName: fileName,
        imageDataUrl: dataUrl,
      }));
    },
    [onChangeOptions]
  );

  const loadImagePathForWatermark = useCallback(
    async (filePath: string) => {
      const fileName = filePath.split(/[/\\]/).pop() || 'watermark.png';
      const native = await invoke<{ success: boolean; dataUrl?: string }>(
        'image_generate_thumbnail',
        { filePath, maxDimension: 520 }
      ).catch(() => null);

      if (native?.success && native.dataUrl) {
        onChangeOptions((prev) => ({
          ...prev,
          imagePath: filePath,
          imageData: undefined,
          imageFileName: fileName,
          imageDataUrl: native.dataUrl,
        }));
        return;
      }

      if (window.solsticeAPI?.pdfReadFile) {
        const readRes = await window.solsticeAPI.pdfReadFile(filePath).catch(() => null);
        if (readRes?.success && readRes.data) {
          await applyImageBytes(new Uint8Array(readRes.data), fileName, filePath);
        }
      }
    },
    [applyImageBytes, onChangeOptions]
  );

  const handleSelectImageFile = async () => {
    try {
      if (!window.solsticeAPI?.pdfSelectImages) return;
      const res = await window.solsticeAPI.pdfSelectImages();
      if (!res.canceled && res.filePaths.length > 0) {
        await loadImagePathForWatermark(res.filePaths[0]);
      }
    } catch (err) {
      console.warn('[Watermark] Failed to select image:', err);
    }
  };

  const handleDropImage = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const nativePath = (file as unknown as { path?: string }).path || undefined;
        await applyImageBytes(bytes, file.name, nativePath);
      }
    }
  };

  const handleDropImagePaths = useCallback(
    async (paths: string[]) => {
      const imgPath = paths.find((p) => /\.(png|jpe?g|webp)$/i.test(p));
      if (imgPath) await loadImagePathForWatermark(imgPath);
    },
    [loadImagePathForWatermark]
  );

  useTauriFileDrop({
    enabled: options.type === 'image' && !options.imageDataUrl,
    onDropPaths: handleDropImagePaths,
    onDragChange: setIsDragOver,
  });

  if (options.type === 'image') {
    return (
      <div className="space-y-2">
        <label className="text-xs font-semibold text-on-surface block">Watermark Image</label>
        {options.imageDataUrl ? (
          <div className="p-2.5 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-white dark:bg-[#252529] border border-slate-900/[0.06] dark:border-transparent p-1 flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={options.imageDataUrl}
                alt="Watermark preview"
                className="max-w-full max-h-full object-contain"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-on-surface truncate">
                {options.imageFileName || 'Custom Image'}
              </p>
              <button
                type="button"
                onClick={handleSelectImageFile}
                className="text-[11px] text-slate-500 hover:text-on-surface font-medium cursor-pointer"
              >
                Replace image
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                onChangeOptions((prev) => ({
                  ...prev,
                  imageDataUrl: undefined,
                  imagePath: undefined,
                  imageData: undefined,
                  imageFileName: undefined,
                }))
              }
              className="p-1.5 rounded-lg text-slate-400 hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
              title="Remove image"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleSelectImageFile}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDropImage}
            className={cn(
              'w-full border border-dashed rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all',
              isDragOver
                ? 'border-[#141416]/40 dark:border-white/30 bg-slate-900/[0.04] dark:bg-[#2e2e34]'
                : 'border-slate-900/[0.14] dark:border-white/[0.12] bg-[#f6f8fb] dark:bg-[#1c1c20] hover:border-slate-900/[0.25] dark:hover:border-white/[0.22]'
            )}
          >
            <div className="w-8 h-8 rounded-xl bg-white dark:bg-[#2b2b31] shadow-2xs dark:shadow-none text-slate-500 dark:text-slate-300 flex items-center justify-center mb-1.5">
              <Upload className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold text-on-surface">Choose PNG, JPG, or WebP</span>
            <span className="text-[11px] text-slate-400 mt-0.5">Click or drop an image here</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <label className="text-xs font-semibold text-on-surface block">Watermark Text</label>
      <input
        type="text"
        value={options.text}
        onChange={(e) => onChangeOptions((prev) => ({ ...prev, text: e.target.value }))}
        placeholder="e.g. CONFIDENTIAL"
        className="w-full h-9 px-3 rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] border border-slate-900/[0.06] dark:border-transparent text-xs font-medium text-on-surface focus:outline-none focus:bg-white dark:focus:bg-[#222227] transition-colors"
      />

      <div className="flex flex-wrap gap-1.5">
        {WATERMARK_PRESETS.map((preset) => {
          const isSelected = options.text === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onChangeOptions((prev) => ({ ...prev, text: preset }))}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[10.5px] font-medium transition-all cursor-pointer',
                isSelected
                  ? 'bg-[#141416] text-white dark:bg-[#383842] dark:text-[#f4f4f6] font-semibold'
                  : 'bg-[#f6f8fb] dark:bg-[#1c1c20] hover:bg-slate-200/70 dark:hover:bg-[#2f2f36] text-slate-600 dark:text-slate-300'
              )}
            >
              {preset}
            </button>
          );
        })}
      </div>
    </div>
  );
};
