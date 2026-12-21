import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Download, Loader2, X } from 'lucide-react';
import { PhotoDocument, PhotoExportFormat } from '@shared/types/photo';
import { PhotoSlider } from './PhotoControls';

interface PhotoExportModalProps {
  doc: PhotoDocument;
  onClose: () => void;
  onExport: (format: PhotoExportFormat, quality: number) => Promise<void>;
}

const FORMATS: Array<{ id: PhotoExportFormat; label: string; note: string }> = [
  { id: 'png', label: 'PNG', note: 'Lossless · Transparency' },
  { id: 'jpg', label: 'JPEG', note: 'Smaller file · Adjustable quality' },
  { id: 'webp', label: 'WebP', note: 'Lossless · Modern web' },
  { id: 'tiff', label: 'TIFF', note: 'Lossless · Print & archive' },
];

export const PhotoExportModal: React.FC<PhotoExportModalProps> = ({
  doc,
  onClose,
  onExport,
}) => {
  const [format, setFormat] = useState<PhotoExportFormat>('png');
  const [quality, setQuality] = useState(95);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExport(format, quality);
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      onClick={() => !exporting && onClose()}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[390px] rounded-[10px] bg-[#252529] border border-white/[0.1] shadow-2xl overflow-hidden text-[12px]"
      >
        <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between">
          <div>
            <h2 className="text-[13px] font-semibold text-[#f4f4f6]">Export Full Resolution</h2>
            <p className="text-[10.5px] text-[#8f8f98] photo-tabular mt-0.5">
              {doc.width.toLocaleString()} × {doc.height.toLocaleString()} px · Original lossless pipeline
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#8f8f98] hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFormat(f.id)}
                className={`p-2.5 rounded-[7px] text-left border transition-colors cursor-pointer ${
                  format === f.id
                    ? 'bg-[#624e94]/30 border-[#8f74c9] text-white'
                    : 'bg-[#1d1d21] border-white/[0.07] text-[#c4c4cc] hover:border-white/[0.18]'
                }`}
              >
                <div className="text-[12px] font-semibold">{f.label}</div>
                <div className="text-[10px] text-[#8f8f98] mt-0.5">{f.note}</div>
              </button>
            ))}
          </div>

          {format === 'jpg' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#a1a1aa]">JPEG Quality</span>
                <span className="photo-tabular text-[#ececef] font-medium">{quality}%</span>
              </div>
              <PhotoSlider
                min={60}
                max={100}
                value={quality}
                onChange={setQuality}
                onReset={() => setQuality(95)}
              />
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-white/[0.07] bg-[#202024] flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            className="h-[28px] px-3 rounded-[6px] text-[11.5px] text-[#a1a1aa] hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="h-[28px] px-3.5 rounded-[6px] inline-flex items-center gap-1.5 text-[11.5px] font-medium bg-[#6e58a6] hover:bg-[#7d66b8] text-white cursor-pointer disabled:opacity-60"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>{exporting ? 'Encoding...' : `Export ${format.toUpperCase()}`}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
