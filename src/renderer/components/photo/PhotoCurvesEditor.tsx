import React, { useMemo, useRef, useState } from 'react';
import { CurvePoint, PhotoCurvesData } from '@shared/types/photo';
import { buildChannelLut256, DEFAULT_CURVE_POINTS } from './engine/photoCurvesLut';

type CurveChannel = 'master' | 'red' | 'green' | 'blue';

interface PhotoCurvesEditorProps {
  curves: PhotoCurvesData;
  onChange: (next: PhotoCurvesData) => void;
  onCommit: () => void;
}

const CHANNEL_STYLE: Record<CurveChannel, { label: string; stroke: string }> = {
  master: { label: 'RGB', stroke: '#e4e4e7' },
  red: { label: 'R', stroke: '#f87171' },
  green: { label: 'G', stroke: '#4ade80' },
  blue: { label: 'B', stroke: '#60a5fa' },
};

export const PhotoCurvesEditor: React.FC<PhotoCurvesEditorProps> = ({
  curves,
  onChange,
  onCommit,
}) => {
  const [channel, setChannel] = useState<CurveChannel>('master');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const points = curves[channel] || DEFAULT_CURVE_POINTS;

  const polylinePath = useMemo(() => {
    const lut = buildChannelLut256(points);
    const cmds: string[] = [];
    for (let i = 0; i < 256; i += 2) {
      const x = (i / 255) * 180;
      const y = (1 - lut[i] / 255) * 140;
      cmds.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const lastY = (1 - lut[255] / 255) * 140;
    cmds.push(`L180,${lastY.toFixed(1)}`);
    return cmds.join(' ');
  }, [points]);

  const toNormalized = (e: React.PointerEvent): CurvePoint => {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const updateChannel = (nextPts: CurvePoint[]) => {
    onChange({ ...curves, [channel]: nextPts });
  };

  const handleSvgPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const pt = toNormalized(e);
    // Check if clicking near an existing control point
    const hitIdx = points.findIndex((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 0.065);
    if (hitIdx >= 0) {
      setActiveIdx(hitIdx);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    // Insert new control point
    const next = [...points, pt].sort((a, b) => a.x - b.x);
    const insertedIdx = next.indexOf(pt);
    updateChannel(next);
    setActiveIdx(insertedIdx);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    if (activeIdx === null) return;
    const pt = toNormalized(e);
    const next = [...points];
    const isFirst = activeIdx === 0;
    const isLast = activeIdx === next.length - 1;
    const minX = isFirst ? 0 : next[activeIdx - 1].x + 0.015;
    const maxX = isLast ? 1 : next[activeIdx + 1].x - 0.015;
    next[activeIdx] = {
      x: isFirst ? Math.min(0.9, pt.x) : isLast ? Math.max(0.1, pt.x) : Math.max(minX, Math.min(maxX, pt.x)),
      y: pt.y,
    };
    updateChannel(next);
  };

  const handleSvgPointerUp = () => {
    if (activeIdx !== null) {
      setActiveIdx(null);
      onCommit();
    }
  };

  const handleRemovePoint = (idx: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (points.length <= 2 || idx === 0 || idx === points.length - 1) return;
    const next = points.filter((_, i) => i !== idx);
    updateChannel(next);
    onCommit();
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center rounded-[5px] bg-[#1c1c1f] p-0.5 border border-white/[0.07]">
          {(['master', 'red', 'green', 'blue'] as CurveChannel[]).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannel(ch)}
              className={`px-2 py-0.5 rounded-[4px] text-[10px] font-medium transition-colors cursor-pointer ${
                channel === ch ? 'bg-[#323238] text-white' : 'text-[#8f8f98] hover:text-[#d4d4d8]'
              }`}
            >
              {CHANNEL_STYLE[ch].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            updateChannel([
              { x: 0, y: 0 },
              { x: 1, y: 1 },
            ]);
            onCommit();
          }}
          className="text-[10px] text-[#8f8f98] hover:text-white transition-colors cursor-pointer"
        >
          Reset
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 180 140"
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        className="w-full h-[140px] rounded-[5px] bg-[#1a1a1d] border border-white/[0.08] cursor-crosshair select-none touch-none"
      >
        {/* Subtle 4x4 grid */}
        {[1, 2, 3].map((i) => (
          <React.Fragment key={i}>
            <line x1={(180 / 4) * i} y1={0} x2={(180 / 4) * i} y2={140} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            <line x1={0} y1={(140 / 4) * i} x2={180} y2={(140 / 4) * i} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
          </React.Fragment>
        ))}

        {/* Identity reference diagonal */}
        <line x1={0} y1={140} x2={180} y2={0} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" strokeWidth="1" />

        {/* Evaluated spline */}
        <path d={polylinePath} fill="none" stroke={CHANNEL_STYLE[channel].stroke} strokeWidth="1.7" />

        {/* Control nodes */}
        {points.map((pt, idx) => (
          <circle
            key={idx}
            cx={pt.x * 180}
            cy={(1 - pt.y) * 140}
            r={activeIdx === idx ? 4.5 : 3.5}
            fill={activeIdx === idx ? '#8f74c9' : '#18181b'}
            stroke="#ffffff"
            strokeWidth="1.4"
            onDoubleClick={(e) => handleRemovePoint(idx, e)}
            onContextMenu={(e) => handleRemovePoint(idx, e)}
            className="cursor-pointer"
          />
        ))}
      </svg>
      <p className="text-[9.5px] text-[#6d6d76]">
        Click line to add point · Double-click point to remove
      </p>
    </div>
  );
};
