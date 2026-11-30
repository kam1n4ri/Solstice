import React, { useState } from 'react';
import {
  PdfAnnotation,
  PdfHighlightAnnotation,
  PdfPathAnnotation,
} from './PdfAnnotationTypes';
import { NormalizedRect, rectBaseToViewport } from './pdfRotationGeometry';

interface PdfAnnotationSvgProps {
  pageWidth: number;
  pageHeight: number;
  rotation: number;
  annotations: PdfAnnotation[];
  previewHighlightRect: NormalizedRect | null;
  highlightColor: string;
  currentPoints: { xRatio: number; yRatio: number }[];
  penColor: string;
  penWidth: number;
  pointsToSvgPath: (points: { xRatio: number; yRatio: number }[]) => string;
  isEraser: boolean;
  onEraseStart: (e: React.MouseEvent, id: string) => void;
  onEraseHover: (id: string) => void;
}

export const PdfAnnotationSvg: React.FC<PdfAnnotationSvgProps> = ({
  pageWidth,
  pageHeight,
  rotation,
  annotations,
  previewHighlightRect,
  highlightColor,
  currentPoints,
  penColor,
  penWidth,
  pointsToSvgPath,
  isEraser,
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

      {previewHighlightRect && (
        <rect
          x={previewHighlightRect.xRatio * pageWidth}
          y={previewHighlightRect.yRatio * pageHeight}
          width={previewHighlightRect.widthRatio * pageWidth}
          height={previewHighlightRect.heightRatio * pageHeight}
          fill={highlightColor}
          className="mix-blend-multiply rounded-sm"
        />
      )}

      {annotations
        .filter((a): a is PdfPathAnnotation => a.type === 'pen')
        .map((p) => {
          const pathD = pointsToSvgPath(p.points);
          const isHoverErase = isEraser && hoveredAnnId === p.id;
          return (
            <g key={p.id}>
              <path
                d={pathD}
                stroke={p.color}
                strokeWidth={p.width}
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
                  strokeWidth={Math.max(14, p.width + 10)}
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

      {currentPoints.length >= 2 && (
        <path
          d={pointsToSvgPath(currentPoints)}
          stroke={penColor}
          strokeWidth={penWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
    </svg>
  );
};
