import React from 'react';
import { PhotoHistogramData } from './engine/PhotoGpuRenderer';

interface PhotoHistogramProps {
  data: PhotoHistogramData | null;
}

function buildAreaPath(bins: number[], w: number, h: number): string {
  if (!bins.length) return '';
  const step = w / Math.max(1, bins.length - 1);
  const pts = bins.map((v, i) => `${(i * step).toFixed(1)},${(h - v * (h - 4)).toFixed(1)}`);
  return `M0,${h} L${pts.join(' L')} L${w},${h} Z`;
}

export const PhotoHistogram: React.FC<PhotoHistogramProps> = ({ data }) => {
  const w = 220;
  const h = 52;

  return (
    <div className="rounded-[5px] bg-[#1a1a1d] border border-white/[0.08] overflow-hidden p-1">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[52px] block">
        {data ? (
          <>
            <path d={buildAreaPath(data.r, w, h)} fill="rgba(239, 68, 68, 0.28)" />
            <path d={buildAreaPath(data.g, w, h)} fill="rgba(74, 222, 128, 0.25)" />
            <path d={buildAreaPath(data.b, w, h)} fill="rgba(96, 165, 250, 0.28)" />
            <path d={buildAreaPath(data.luma, w, h)} fill="rgba(244, 244, 246, 0.22)" />
          </>
        ) : (
          <line x1={0} y1={h - 2} x2={w} y2={h - 2} stroke="rgba(255,255,255,0.1)" />
        )}
      </svg>
    </div>
  );
};
