import React, { useState } from 'react';
import {
  PdfAnnotation,
  PdfHighlightAnnotation,
  PdfPathAnnotation,
} from './PdfAnnotationTypes';
import { baseToViewport, rectBaseToViewport } from './pdfRotationGeometry';

export function pointsToSmoothSvgPath(
  points: { xRatio: number; yRatio: number }[],
  pageWidth: number,
  pageHeight: number,
  rotation: number
): string {
  const len = points.length;
  if (len < 2) return '';
  const mapped = new Array<{ x: number; y: number }>(len);
  for (let i = 0; i < len; i++) {
    const pt = baseToViewport(points[i].xRatio, points[i].yRatio, rotation);
    mapped[i] = { x: pt.x * pageWidth, y: pt.y * pageHeight };
  }
  if (len === 2) {
    return `M ${mapped[0].x} ${mapped[0].y} L ${mapped[1].x} ${mapped[1].y}`;
  }
  const parts = [`M ${mapped[0].x} ${mapped[0].y}`];
  for (let i = 1; i < len - 1; i++) {
    const midX = (mapped[i].x + mapped[i + 1].x) / 2;
    const midY = (mapped[i].y + mapped[i + 1].y) / 2;
    parts.push(`Q ${mapped[i].x} ${mapped[i].y} ${midX} ${midY}`);
  }
  const last = mapped[len - 1];
  parts.push(`L ${last.x} ${last.y}`);
  return parts.join(' ');
}

interface PdfAnnotationSvgProps {
  pageWidth: number;
  pageHeight: number;
  scale: number;
  rotation: number;
  annotations: PdfAnnotation[];
  highlightColor: string;
  penColor: string;
  penWidth: number;
  isEraser: boolean;
  livePathRef: React.RefObject<SVGPathElement>;
  liveHighlightRef: React.RefObject<SVGRectElement>;
  onEraseStart: (e: React.MouseEvent, id: string) => void;
  onEraseHover: (id: string) => void;
}

const PdfAnnotationSvgComponent: React.FC<PdfAnnotationSvgProps> = ({
  pageWidth,
  pageHeight,
  scale,
  rotation,
  annotations,
  highlightColor,
  penColor,
  penWidth,
  isEraser,
  livePathRef,
  liveHighlightRef,
  onEraseStart,
  onEraseHover,
}) => {
  const [hoveredAnnId, setHoveredAnnId] = useState<string | null>(null);

  return (
    <svg
      width={pageWidth}
      height={pageHeight}
      className="absolute inset-0 w-full h-full pointer-events-none"
    >
      {annotations
        .filter((a): a is PdfHighlightAnnotation => a.type === 'highlight')
        .map((hl) => {
          const viewRect = rectBaseToViewport(hl.rect, rotation);
          const isHoverErase = isEraser && hoveredAnnId === hl.id;
          return (
            <rect
              key={hl.id}
              x={viewRect.xRatio * pageWidth}
              y={viewRect.yRatio * pageHeight}
              width={viewRect.widthRatio * pageWidth}
              height={viewRect.heightRatio * pageHeight}
              fill={hl.color}
              stroke={isHoverErase ? '#e11d48' : undefined}
              strokeWidth={isHoverErase ? 1.5 : 0}
              opacity={isHoverErase ? 0.45 : 1}
              onMouseDown={(e) => onEraseStart(e, hl.id)}
              onMouseEnter={() => {
                setHoveredAnnId(hl.id);
                onEraseHover(hl.id);
              }}
              onMouseLeave={() => setHoveredAnnId((prev) => (prev === hl.id ? null : prev))}
              className={`mix-blend-multiply rounded-sm transition-opacity ${
                isEraser ? 'pointer-events-auto cursor-pointer' : ''
              }`}
            />
          );
        })}

      {/* Live drag-highlight preview (mutated directly in RAF with zero React re-renders) */}
      <rect
        ref={liveHighlightRef}
        x={0}
        y={0}
        width={0}
        height={0}
        visibility="hidden"
        fill={highlightColor}
        className="mix-blend-multiply rounded-sm"
      />

      {annotations
        .filter((a): a is PdfPathAnnotation => a.type === 'pen')
        .map((p) => {
          const pathD = pointsToSmoothSvgPath(p.points, pageWidth, pageHeight, rotation);
          const isHoverErase = isEraser && hoveredAnnId === p.id;
          return (
            <g key={p.id}>
              <path
                d={pathD}
                stroke={p.color}
                strokeWidth={p.width * scale}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={isHoverErase ? 0.35 : 1}
                fill="none"
                className="transition-opacity"
              />
              {isEraser && (
                <path
                  d={pathD}
                  stroke="transparent"
                  strokeWidth={Math.max(14, p.width * scale + 10)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                  onMouseDown={(e) => onEraseStart(e, p.id)}
                  onMouseEnter={() => {
                    setHoveredAnnId(p.id);
                    onEraseHover(p.id);
                  }}
                  onMouseLeave={() => setHoveredAnnId((prev) => (prev === p.id ? null : prev))}
                  className="pointer-events-auto cursor-pointer"
                />
              )}
            </g>
          );
        })}

      {/* Live freehand stroke preview (mutated directly in RAF with zero React re-renders) */}
      <path
        ref={livePathRef}
        d=""
        stroke={penColor}
        strokeWidth={penWidth * scale}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
};

export const PdfAnnotationSvg = React.memo(PdfAnnotationSvgComponent);
