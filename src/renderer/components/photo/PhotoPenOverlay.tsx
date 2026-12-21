import React from 'react';
import { PhotoBezierPoint } from '@shared/types/photo';
import { PhotoCamera } from './engine/photoMatrixUtils';

interface PhotoPenOverlayProps {
  points: PhotoBezierPoint[];
  closed: boolean;
  cursorDocPos: { x: number; y: number } | null;
  nearCloseFirst: boolean;
  camera: PhotoCamera;
}

/**
 * Interactive Cubic Bezier Pen path overlay (Illustrator / Affinity style):
 * renders smooth curves, anchor nodes, tangent handles, and close-loop highlight.
 */
export const PhotoPenOverlay: React.FC<PhotoPenOverlayProps> = ({
  points,
  closed,
  cursorDocPos,
  nearCloseFirst,
  camera,
}) => {
  if (points.length === 0) return null;

  const toScreen = (x: number, y: number) => ({
    x: camera.panX + x * camera.zoom,
    y: camera.panY + y * camera.zoom,
  });

  const buildPathD = () => {
    const first = toScreen(points[0].x, points[0].y);
    let d = `M ${first.x} ${first.y}`;
    for (let i = 1; i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const c1 = toScreen(p0.outX, p0.outY);
      const c2 = toScreen(p1.inX, p1.inY);
      const end = toScreen(p1.x, p1.y);
      d += ` C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`;
    }
    if (closed && points.length >= 3) {
      const last = points[points.length - 1];
      const p0 = points[0];
      const c1 = toScreen(last.outX, last.outY);
      const c2 = toScreen(p0.inX, p0.inY);
      const end = toScreen(p0.x, p0.y);
      d += ` C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y} Z`;
    }
    return d;
  };

  const last = points[points.length - 1];
  const lastScreen = toScreen(last.x, last.y);
  const lastOutScreen = toScreen(last.outX, last.outY);
  const cursorScreen = cursorDocPos ? toScreen(cursorDocPos.x, cursorDocPos.y) : null;
  const firstScreen = toScreen(points[0].x, points[0].y);

  return (
    <svg className="pointer-events-none absolute inset-0 w-full h-full z-30 overflow-visible">
      {/* Main Bezier Path */}
      <path
        d={buildPathD()}
        fill={closed ? 'rgba(143, 116, 201, 0.16)' : 'none'}
        stroke="#000000"
        strokeWidth="3"
        strokeOpacity="0.45"
      />
      <path
        d={buildPathD()}
        fill="none"
        stroke="#baa4eb"
        strokeWidth="1.75"
      />

      {/* Rubber-band preview from last point to cursor */}
      {!closed && cursorScreen && (
        <path
          d={`M ${lastScreen.x} ${lastScreen.y} C ${lastOutScreen.x} ${lastOutScreen.y}, ${cursorScreen.x} ${cursorScreen.y}, ${cursorScreen.x} ${cursorScreen.y}`}
          fill="none"
          stroke="#baa4eb"
          strokeWidth="1.25"
          strokeDasharray="4 4"
          strokeOpacity="0.85"
        />
      )}

      {/* Tangent handles & anchor nodes */}
      {points.map((pt, idx) => {
        const p = toScreen(pt.x, pt.y);
        const hIn = toScreen(pt.inX, pt.inY);
        const hOut = toScreen(pt.outX, pt.outY);
        const hasIn = Math.hypot(pt.inX - pt.x, pt.inY - pt.y) > 0.5;
        const hasOut = Math.hypot(pt.outX - pt.x, pt.outY - pt.y) > 0.5;
        const isLast = idx === points.length - 1;
        const isFirstCloseTarget = idx === 0 && nearCloseFirst && !closed && points.length >= 3;

        return (
          <g key={idx}>
            {hasIn && (
              <>
                <line x1={p.x} y1={p.y} x2={hIn.x} y2={hIn.y} stroke="#9b81d4" strokeWidth="1" />
                <circle cx={hIn.x} cy={hIn.y} r="3.2" fill="#8f74c9" stroke="#ffffff" strokeWidth="1" />
              </>
            )}
            {hasOut && (
              <>
                <line x1={p.x} y1={p.y} x2={hOut.x} y2={hOut.y} stroke="#9b81d4" strokeWidth="1" />
                <circle cx={hOut.x} cy={hOut.y} r="3.2" fill="#8f74c9" stroke="#ffffff" strokeWidth="1" />
              </>
            )}
            {isFirstCloseTarget && (
              <circle cx={firstScreen.x} cy={firstScreen.y} r="9" fill="rgba(143,116,201,0.28)" stroke="#baa4eb" strokeWidth="1.5" />
            )}
            <rect
              x={p.x - 3.5}
              y={p.y - 3.5}
              width="7"
              height="7"
              rx="1"
              fill={isLast ? '#8f74c9' : '#ffffff'}
              stroke={isLast ? '#ffffff' : '#8f74c9'}
              strokeWidth="1.5"
            />
          </g>
        );
      })}
    </svg>
  );
};
