import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { PhotoDocument } from '@shared/types/photo';
import { CANVAS_PRESETS } from './state/photoDefaults';

interface PhotoNewCanvasModalProps {
  onClose: () => void;
  onCreate: (opts: {
    title: string;
    width: number;
    height: number;
    dpi: number;
    background: PhotoDocument['background'];
    backgroundColor?: string;
  }) => void;
}

export const PhotoNewCanvasModal: React.FC<PhotoNewCanvasModalProps> = ({
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('Untitled');
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [dpi, setDpi] = useState(144);
  const [background, setBackground] = useState<PhotoDocument['background']>('transparent');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      title: title.trim() || 'Untitled',
      width: Math.max(16, Math.min(16384, Number(width) || 1920)),
      height: Math.max(16, Math.min(16384, Number(height) || 1080)),
      dpi: Math.max(72, Math.min(600, Number(dpi) || 144)),
      background,
    });
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <motion.form
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        className="w-full max-w-[420px] rounded-[10px] bg-[#252529] border border-white/[0.1] shadow-2xl overflow-hidden text-[12px]"
      >
        <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-[#f4f4f6]">New Canvas</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-6 h-6 rounded-[5px] inline-flex items-center justify-center text-[#8f8f98] hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] text-[#9a9aa2]">Name</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="photo-input-field w-full h-[28px] px-2.5 text-[12px]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] text-[#9a9aa2]">Presets</span>
            <div className="grid grid-cols-2 gap-1.5">
              {CANVAS_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setWidth(p.width);
                    setHeight(p.height);
                    setDpi(p.dpi);
                  }}
                  className="px-2.5 py-1.5 rounded-[6px] text-left bg-[#1d1d21] hover:bg-[#2f2f35] border border-white/[0.06] text-[11px] text-[#d4d4d8] transition-colors cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] text-[#9a9aa2]">Width (px)</label>
              <input
                type="number"
                min={16}
                max={16384}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                className="photo-input-field photo-tabular w-full h-[28px] px-2 text-[12px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[#9a9aa2]">Height (px)</label>
              <input
                type="number"
                min={16}
                max={16384}
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                className="photo-input-field photo-tabular w-full h-[28px] px-2 text-[12px]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[#9a9aa2]">DPI</label>
              <input
                type="number"
                min={72}
                max={600}
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value))}
                className="photo-input-field photo-tabular w-full h-[28px] px-2 text-[12px]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] text-[#9a9aa2]">Background</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['transparent', 'white', 'black'] as const).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => setBackground(bg)}
                  className={`h-[28px] rounded-[6px] text-[11.5px] capitalize cursor-pointer transition-colors ${
                    background === bg
                      ? 'bg-[#6e58a6] text-white font-medium'
                      : 'bg-[#1d1d21] text-[#a1a1aa] hover:text-white border border-white/[0.06]'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-white/[0.07] bg-[#202024] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-[28px] px-3 rounded-[6px] text-[11.5px] text-[#a1a1aa] hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-[28px] px-3.5 rounded-[6px] text-[11.5px] font-medium bg-[#6e58a6] hover:bg-[#7d66b8] text-white cursor-pointer"
          >
            Create Canvas
          </button>
        </div>
      </motion.form>
    </div>
  );
};
