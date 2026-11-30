import React, { useState, useCallback, useEffect } from 'react';
import { Upload, X } from 'lucide-react';
import { WatermarkOptions, WATERMARK_PRESETS } from './PdfWatermarkTypes';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';

interface PdfWatermarkContentOptionsProps {
  options: WatermarkOptions;
  onChangeOptions: (updater: (prev: WatermarkOptions) => WatermarkOptions) => void;
}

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
    (bytes: Uint8Array, fileName: string, filePath?: string) => {
      const lower = fileName.toLowerCase();
      const mime = lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
      const dataUrl = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: mime }));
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

  const handleSelectImageFile = async () => {
    try {
      if (!window.solsticeAPI?.pdfSelectImages || !window.solsticeAPI?.pdfReadFile) return;
      const res = await window.solsticeAPI.pdfSelectImages();
      if (!res.canceled && res.filePaths.length > 0) {
        const filePath = res.filePaths[0];
        const fileName = filePath.split(/[/\\]/).pop() || 'watermark.png';
        const readRes = await window.solsticeAPI.pdfReadFile(filePath);
        if (readRes.success && readRes.data) {
          applyImageBytes(new Uint8Array(readRes.data), fileName, filePath);
        }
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
        applyImageBytes(bytes, file.name, nativePath);
      }
    }
  };

  const handleDropImagePaths = useCallback(
    async (paths: string[]) => {
      const imgPath = paths.find((p) => /\.(png|jpe?g|webp)$/i.test(p));
      if (!imgPath || !window.solsticeAPI?.pdfReadFile) return;
      const readRes = await window.solsticeAPI.pdfReadFile(imgPath).catch(() => null);
      if (readRes?.success && readRes.data) {
        const fileName = imgPath.split(/[/\\]/).pop() || 'watermark.png';
        applyImageBytes(new Uint8Array(readRes.data), fileName, imgPath);
      }
    },
    [applyImageBytes]
  );

  useTauriFileDrop({
    enabled: options.type === 'image' && !options.imageDataUrl,
    onDropPaths: handleDropImagePaths,
    onDragChange: setIsDragOver,
  });

  if (options.type === 'image') {
    return (
      <div className="space-y-2">
        <label className="text-xs font-semibold text-on-surface block">Watermark Graphic</label>
        {options.imageDataUrl ? (
          <div className="p-2 rounded-xl border border-outline-variant/25 bg-surface-container-low flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-white border border-outline-variant/25 p-1 flex items-center justify-center overflow-hidden flex-shrink-0">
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
                className="text-[11px] text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 font-medium cursor-pointer"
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
                  imageFileName: undefined,
                }))
              }
              className="p-1 rounded-lg text-outline hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
              title="Remove image"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div
            onClick={handleSelectImageFile}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDropImage}
            className={`border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
              isDragOver
                ? 'border-rose-300 bg-rose-50/40 dark:bg-rose-950/30'
                : 'border-outline-variant/35 bg-surface-container-low/60 hover:border-rose-300/70 dark:hover:border-rose-700/60 hover:bg-surface-container-low'
            }`}
          >
            <div className="w-8 h-8 rounded-xl bg-surface-container-lowest border border-outline-variant/25 text-outline flex items-center justify-center mb-1.5">
              <Upload className="w-4 h-4 text-on-surface-variant" />
            </div>
            <span className="text-xs font-semibold text-on-surface">Choose custom image</span>
            <span className="text-[10px] text-on-surface-variant mt-0.5">PNG, JPG, or WebP</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-on-surface block">Watermark Text</label>
      <input
        type="text"
        value={options.text}
        onChange={(e) => onChangeOptions((prev) => ({ ...prev, text: e.target.value }))}
        placeholder="e.g. CONFIDENTIAL"
        className="w-full px-3 py-1.5 rounded-xl border border-outline-variant/30 bg-surface-container-low text-xs font-semibold text-on-surface focus:outline-none focus:border-rose-300/70 transition-colors"
      />

      {/* Quick Pale Preset Buttons */}
      <div className="flex flex-wrap gap-1 pt-0.5">
        {WATERMARK_PRESETS.map((preset) => {
          const isSelected = options.text === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onChangeOptions((prev) => ({ ...prev, text: preset }))}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-medium border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-rose-50/90 dark:bg-rose-950/45 border-rose-200/80 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 font-semibold'
                  : 'bg-surface-container-low hover:bg-surface-container border-outline-variant/25 text-on-surface-variant'
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>
    </div>
  );
};
