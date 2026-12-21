import React from 'react';
import { PhotoToolId } from '@shared/types/photo';

interface IconProps {
  className?: string;
}

const base = {
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

/**
 * Weighted solid + crisp-stroke pro photo icons modeled after native macOS / Affinity glyphs.
 * Zero thin wireframe stick-drawings and zero AI-slop stars/emojis.
 */
export const PhotoToolIcon: React.FC<{
  tool: PhotoToolId;
  variant?: string;
  className?: string;
}> = ({ tool, variant, className = 'w-[19px] h-[19px]' }) => {
  switch (tool) {
    case 'move':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="M10 1.8 7.2 5h2v4.2H5v-2L1.8 10 5 12.8v-2h4.2V15h-2l2.8 3.2 2.8-3.2h-2v-4.2H15v2l3.2-2.8L15 7.2v2h-4.2V5h2L10 1.8Z" />
        </svg>
      );
    case 'marquee':
      if (variant === 'ellipse') {
        return (
          <svg {...base} className={className}>
            <ellipse cx="10" cy="10" rx="6.8" ry="5.8" strokeDasharray="2.8 2.4" />
          </svg>
        );
      }
      return (
        <svg {...base} className={className}>
          <rect x="3.2" y="4.2" width="13.6" height="11.6" rx="1.5" strokeDasharray="2.8 2.4" />
        </svg>
      );
    case 'lasso':
      return (
        <svg {...base} className={className}>
          <path d="M10 3.2c4.1 0 7 2.2 7 5.3 0 3.1-2.9 5.3-7 5.3s-7-2.2-7-5.3c0-3.1 2.9-5.3 7-5.3Z" />
          <circle cx="8" cy="13.8" r="1.7" fill="currentColor" stroke="none" />
          <path d="M8 14.8c0 1.7 1.4 2.4 2.8 2.1" />
        </svg>
      );
    case 'wand':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <path d="M3.2 16.8 11.4 8.6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M10.8 9.2 13 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M10 2.8v2.4M14.8 5.2l1.7-1.7M17.2 10h-2.4M14.8 14.8l1.7 1.7M5.2 5.2 3.5 3.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
        </svg>
      );
    case 'crop':
      return (
        <svg {...base} strokeWidth={1.85} className={className}>
          <path d="M6 2.8v11.2h11.2" />
          <path d="M2.8 6H14v11.2" />
        </svg>
      );
    case 'eyedropper':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="M16.8 3.2a2.2 2.2 0 0 0-3.1 0l-1.9 1.9-.9-.9a.8.8 0 0 0-1.1 1.1l.6.6-6.2 6.2a1.8 1.8 0 0 0-.5.9L3 16.2a.7.7 0 0 0 .8.8l3.2-.7c.3-.1.6-.2.9-.5l6.2-6.2.6.6a.8.8 0 0 0 1.1-1.1l-.9-.9 1.9-1.9a2.2 2.2 0 0 0 0-3.1Zm-9.9 11.3-2.1.5.5-2.1 5.8-5.8 1.6 1.6-5.8 5.8Z" />
        </svg>
      );
    case 'heal':
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <rect x="6.4" y="2.2" width="7.2" height="15.6" rx="3.6" transform="rotate(45 10 10)" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.65" />
          <circle cx="10" cy="10" r="0.9" fill="currentColor" />
          <circle cx="7.9" cy="10" r="0.75" fill="currentColor" />
          <circle cx="12.1" cy="10" r="0.75" fill="currentColor" />
          <circle cx="10" cy="7.9" r="0.75" fill="currentColor" />
          <circle cx="10" cy="12.1" r="0.75" fill="currentColor" />
        </svg>
      );
    case 'brush':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="M16.6 3.4a1.9 1.9 0 0 0-2.7 0L7.7 9.6l2.7 2.7 6.2-6.2a1.9 1.9 0 0 0 0-2.7Z" />
          <path d="M6.8 10.6c-1.8.4-2.8 1.7-2.9 3.4-.1.9-.6 1.6-1.4 1.9 1.9.7 4.7.3 6.2-1.2.9-.9 1.1-2 .9-2.8l-2.8-1.3Z" />
        </svg>
      );
    case 'clone':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="M10 2.5a3.4 3.4 0 0 0-3.4 3.4c0 1.4.8 2.2.8 3.6h5.2c0-1.4.8-2.2.8-3.6A3.4 3.4 0 0 0 10 2.5Z" />
          <rect x="3.5" y="10.2" width="13" height="3.8" rx="1.4" />
          <rect x="4.5" y="15.2" width="11" height="1.8" rx="0.9" opacity="0.7" />
        </svg>
      );
    case 'eraser':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="m11.4 3.6 5.4 5.4a1.5 1.5 0 0 1 0 2.1l-4.5 4.5H16.5a.8.8 0 0 1 0 1.6H5.2l-2.4-2.4a1.6 1.6 0 0 1 0-2.2l6.5-6.5 2.1-2.5Zm-1.2 3.3L4.4 12.7l2.5 2.5h3l3-3-2.7-5.3Z" />
        </svg>
      );
    case 'gradient':
      if (variant === 'radial') {
        return (
          <svg viewBox="0 0 20 20" fill="none" className={className}>
            <rect x="3.2" y="3.8" width="13.6" height="12.4" rx="2" stroke="currentColor" strokeWidth="1.65" />
            <circle cx="10" cy="10" r="4.4" fill="currentColor" fillOpacity="0.22" />
            <circle cx="10" cy="10" r="2.7" fill="currentColor" fillOpacity="0.52" />
            <circle cx="10" cy="10" r="1.4" fill="currentColor" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 20 20" fill="none" className={className}>
          <rect x="3.2" y="3.8" width="13.6" height="12.4" rx="2" stroke="currentColor" strokeWidth="1.65" />
          <rect x="4" y="4.6" width="4.2" height="10.8" rx="1" fill="currentColor" />
          <rect x="8.2" y="4.6" width="4.2" height="10.8" fill="currentColor" fillOpacity="0.45" />
          <rect x="12.4" y="4.6" width="3.6" height="10.8" rx="0.8" fill="currentColor" fillOpacity="0.18" />
        </svg>
      );
    case 'blur':
      if (variant === 'sharpen') {
        return (
          <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
            <path d="M10 3.2 16.8 16H3.2L10 3.2Z" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="M10 2.6c3.1 4 5.5 7 5.5 9.8a5.5 5.5 0 0 1-11 0c0-2.8 2.4-5.8 5.5-9.8Z" />
        </svg>
      );
    case 'pen':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="M10 2.5 15 11l-2.3 4.8H7.3L5 11l5-8.5Zm0 6.5a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z" />
        </svg>
      );
    case 'type':
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="M4 4h12v2.4h-1.6V5.6H11v9.8h2V17H7v-1.6h2V5.6H5.6v.8H4V4Z" />
        </svg>
      );
    case 'shape':
      if (variant === 'ellipse') {
        return (
          <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
            <circle cx="10" cy="10" r="6.3" />
          </svg>
        );
      }
      if (variant === 'polygon') {
        return (
          <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
            <path d="M10 3.1 16.4 7.7 14 15.6H6L3.6 7.7 10 3.1Z" />
          </svg>
        );
      }
      if (variant === 'line') {
        return (
          <svg {...base} strokeWidth={2.3} className={className}>
            <path d="M4.2 15.8 15.8 4.2" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <rect x="3.8" y="3.8" width="12.4" height="12.4" rx="2.6" />
        </svg>
      );
    case 'ai':
      if (variant === 'upscale') {
        return (
          <svg viewBox="0 0 20 20" fill="none" className={className}>
            <rect x="3" y="9.2" width="7.8" height="7.8" rx="1.6" fill="currentColor" />
            <path d="M11.6 3.2h5.2v5.2M16.6 3.4l-4.8 4.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M3.8 6.4V4.8A1.6 1.6 0 0 1 5.4 3.2h3.4M16.8 11.4v3.8a1.6 1.6 0 0 1-1.6 1.6h-1.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
          </svg>
        );
      }
      if (variant === 'rembg') {
        return (
          <svg viewBox="0 0 20 20" fill="none" className={className}>
            <rect x="3" y="3.4" width="14" height="13.2" rx="2.2" stroke="currentColor" strokeWidth="1.6" strokeDasharray="2.5 2.2" opacity="0.7" />
            <circle cx="10" cy="7.9" r="2.3" fill="currentColor" />
            <path d="M5.8 15c.6-2.3 2.2-3.5 4.2-3.5s3.6 1.2 4.2 3.5H5.8Z" fill="currentColor" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 20 20" fill="currentColor" className={className}>
          <path d="M10 2.2 12.1 7.9 17.8 10l-5.7 2.1L10 17.8l-2.1-5.7L2.2 10l5.7-2.1L10 2.2Z" />
        </svg>
      );
    case 'hand':
      return (
        <svg {...base} strokeWidth={1.65} className={className}>
          <path d="M7.5 10V5a1 1 0 0 1 2 0v4m0-4.8a1 1 0 0 1 2 0V9m0-3.6a1 1 0 0 1 2 0V10m0-2.4a1 1 0 0 1 2 0v4.4c0 3-2.1 5-5 5H9.2c-1.8 0-3.2-.9-4.1-2.4L3.6 12a1.1 1.1 0 0 1 1.8-1.2l2.1 2" />
        </svg>
      );
    case 'zoom':
      return (
        <svg {...base} strokeWidth={1.9} className={className}>
          <circle cx="8.8" cy="8.8" r="5" />
          <path d="m12.8 12.8 4 4" />
        </svg>
      );
  }
};

export const LayerMaskIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className}>
    <rect x="2.8" y="3.8" width="14.4" height="12.4" rx="2" stroke="currentColor" strokeWidth="1.6" />
    <circle cx="10" cy="10" r="3.4" fill="currentColor" />
  </svg>
);

export const AdjustmentLayerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className}>
    <circle cx="10" cy="10" r="6.4" stroke="currentColor" strokeWidth="1.65" />
    <path d="M10 3.6a6.4 6.4 0 0 1 0 12.8V3.6Z" fill="currentColor" />
  </svg>
);

export const CurvesLayerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg {...base} className={className}>
    <path d="M3.2 15.8c3.8 0 4.8-11.6 13.6-11.6" />
    <circle cx="7.4" cy="11.6" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="12.6" cy="6.4" r="1.4" fill="currentColor" stroke="none" />
  </svg>
);

export const LevelsLayerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg {...base} className={className}>
    <path d="M3.2 15h13.6" />
    <path d="M5 15v-3.5M8.2 15V6.5M11.6 15V8.5M15 15V5" strokeWidth={2.1} />
  </svg>
);

export const FlipHorizontalIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className}>
    <path d="M10 3v14" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2" />
    <path d="M7.8 6 3 14h4.8V6Z" fill="currentColor" />
    <path d="M12.2 6 17 14h-4.8V6Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);

export const FlipVerticalIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className}>
    <path d="M3 10h14" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2" />
    <path d="M6 7.8 14 3v4.8H6Z" fill="currentColor" />
    <path d="M6 12.2 14 17v-4.8H6Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);
