import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeftRight } from 'lucide-react';
import { PhotoShapeKind, PhotoToolId } from '@shared/types/photo';
import { PhotoAiSubTool } from '@shared/types/photoAi';
import { PhotoToolIcon } from './PhotoToolIcons';
import { PhotoToolFlyout, ToolFlyoutOption } from './PhotoToolFlyout';
import { cn } from '@/lib/utils';

interface ToolSpec {
  id: PhotoToolId;
  label: string;
  shortcut?: string;
  dividerAfter?: boolean;
  hasFlyout?: boolean;
}

const TOOL_SPECS: ToolSpec[] = [
  { id: 'move', label: 'Move & Transform', shortcut: 'V' },
  { id: 'marquee', label: 'Marquee Selection', shortcut: 'M', hasFlyout: true },
  { id: 'lasso', label: 'Lasso Selection', shortcut: 'L' },
  { id: 'wand', label: 'Magic Wand Selection', shortcut: 'W', dividerAfter: true },
  { id: 'crop', label: 'Crop & Straighten', shortcut: 'C' },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', dividerAfter: true },
  { id: 'heal', label: 'Spot Healing Brush', shortcut: 'J' },
  { id: 'brush', label: 'Paint Brush', shortcut: 'B' },
  { id: 'clone', label: 'Clone Stamp', shortcut: 'S' },
  { id: 'eraser', label: 'Eraser', shortcut: 'E' },
  { id: 'gradient', label: 'Gradient Fill', shortcut: 'G', hasFlyout: true },
  { id: 'blur', label: 'Blur / Sharpen Brush', shortcut: 'R', hasFlyout: true, dividerAfter: true },
  { id: 'pen', label: 'Pen Tool', shortcut: 'P' },
  { id: 'type', label: 'Type Layer', shortcut: 'T' },
  { id: 'shape', label: 'Vector Shape', shortcut: 'U', hasFlyout: true, dividerAfter: true },
  { id: 'ai', label: 'AI Tools', shortcut: 'A', hasFlyout: true, dividerAfter: true },
  { id: 'hand', label: 'Hand (Pan)', shortcut: 'H' },
  { id: 'zoom', label: 'Zoom', shortcut: 'Z' },
];

const FLYOUT_OPTIONS: Partial<Record<PhotoToolId, ToolFlyoutOption[]>> = {
  marquee: [
    { id: 'rect', label: 'Rectangle Marquee' },
    { id: 'ellipse', label: 'Ellipse Marquee' },
  ],
  gradient: [
    { id: 'linear', label: 'Linear Gradient' },
    { id: 'radial', label: 'Radial Gradient' },
  ],
  blur: [
    { id: 'blur', label: 'Blur Brush', subtitle: 'Soften areas locally' },
    { id: 'sharpen', label: 'Sharpen Brush', subtitle: 'Enhance fine detail' },
  ],
  shape: [
    { id: 'rect', label: 'Rectangle' },
    { id: 'ellipse', label: 'Ellipse' },
    { id: 'polygon', label: 'Polygon' },
    { id: 'line', label: 'Line' },
  ],
  ai: [
    { id: 'upscale', label: 'AI Upscale', subtitle: 'Real-ESRGAN & Waifu2x' },
    { id: 'rembg', label: 'Remove Background', subtitle: 'BiRefNet local cutouts' },
  ],
};

interface PhotoToolRailProps {
  activeTool: PhotoToolId;
  activeShapeKind: PhotoShapeKind;
  marqueeShape: 'rect' | 'ellipse';
  blurBrushMode: 'blur' | 'sharpen';
  gradientKind: 'linear' | 'radial';
  activeAiTool: PhotoAiSubTool;
  foregroundColor: string;
  backgroundColor: string;
  onSelectTool: (tool: PhotoToolId) => void;
  onSelectShapeKind: (kind: PhotoShapeKind) => void;
  onChangeMarqueeShape: (shape: 'rect' | 'ellipse') => void;
  onChangeBlurBrushMode: (mode: 'blur' | 'sharpen') => void;
  onChangeGradientKind: (kind: 'linear' | 'radial') => void;
  onSelectAiTool: (sub: PhotoAiSubTool) => void;
  onSwapColors: () => void;
  onResetColors: () => void;
  onFocusColorPanel: () => void;
}

/** Flush borderless matte left tool rail with Photoshop-style side flyout sub-menus. */
export const PhotoToolRail: React.FC<PhotoToolRailProps> = ({
  activeTool,
  activeShapeKind,
  marqueeShape,
  blurBrushMode,
  gradientKind,
  activeAiTool,
  foregroundColor,
  backgroundColor,
  onSelectTool,
  onSelectShapeKind,
  onChangeMarqueeShape,
  onChangeBlurBrushMode,
  onChangeGradientKind,
  onSelectAiTool,
  onSwapColors,
  onResetColors,
  onFocusColorPanel,
}) => {
  const [flyout, setFlyout] = useState<{ tool: PhotoToolId; rect: DOMRect } | null>(null);

  const getActiveVariant = (tool: PhotoToolId): string | undefined => {
    if (tool === 'shape') return activeShapeKind;
    if (tool === 'marquee') return marqueeShape;
    if (tool === 'blur') return blurBrushMode;
    if (tool === 'gradient') return gradientKind;
    if (tool === 'ai') return activeAiTool;
    return undefined;
  };

  const handleToolClick = (spec: ToolSpec, e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (spec.hasFlyout) {
      if (flyout?.tool === spec.id) {
        setFlyout(null);
      } else {
        onSelectTool(spec.id);
        setFlyout({ tool: spec.id, rect });
      }
      return;
    }
    setFlyout(null);
    onSelectTool(spec.id);
  };

  const handleSelectFlyoutOption = (optionId: string) => {
    if (!flyout) return;
    const tool = flyout.tool;
    onSelectTool(tool);
    if (tool === 'shape') onSelectShapeKind(optionId as PhotoShapeKind);
    else if (tool === 'marquee') onChangeMarqueeShape(optionId as 'rect' | 'ellipse');
    else if (tool === 'blur') onChangeBlurBrushMode(optionId as 'blur' | 'sharpen');
    else if (tool === 'gradient') onChangeGradientKind(optionId as 'linear' | 'radial');
    else if (tool === 'ai') onSelectAiTool(optionId as PhotoAiSubTool);
  };

  const flyoutOptions = flyout ? FLYOUT_OPTIONS[flyout.tool] || [] : [];
  const flyoutActiveId = flyout ? getActiveVariant(flyout.tool) || '' : '';

  return (
    <aside
      data-photo-tool-rail="true"
      className="w-[52px] shrink-0 bg-[#242427] rounded-[14px] flex flex-col items-center py-2.5 justify-between"
    >
      <div className="flex flex-col items-center gap-[3px] overflow-y-auto photo-scroll w-full px-1.5">
        {TOOL_SPECS.map((spec) => {
          const isActive = activeTool === spec.id;
          const variant = getActiveVariant(spec.id);
          const title = `${spec.label}${spec.shortcut ? ` (${spec.shortcut})` : ''}`;

          return (
            <React.Fragment key={spec.id}>
              <button
                type="button"
                onClick={(e) => handleToolClick(spec, e)}
                title={title}
                aria-label={title}
                className={cn(
                  'relative w-[36px] h-[34px] rounded-[8px] flex items-center justify-center transition-colors shrink-0 cursor-pointer',
                  isActive
                    ? 'text-white'
                    : 'text-[#dcdce4] hover:text-white hover:bg-[#303036]'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="photo-active-tool-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    className="absolute inset-0 rounded-[8px] bg-[#3a3a41]"
                  />
                )}
                <PhotoToolIcon
                  tool={spec.id}
                  variant={variant}
                  className="relative z-10 w-[19px] h-[19px]"
                />
                {spec.hasFlyout && (
                  <svg
                    viewBox="0 0 6 6"
                    className={cn(
                      'absolute right-[3px] bottom-[3px] z-10 w-[5px] h-[5px] pointer-events-none',
                      isActive || flyout?.tool === spec.id ? 'text-[#c2c2ce]' : 'text-[#7c7c88]'
                    )}
                    fill="currentColor"
                  >
                    <path d="M6 0v6H0L6 0Z" />
                  </svg>
                )}
              </button>
              {spec.dividerAfter && <div className="w-6 h-px bg-white/[0.08] my-1.5 shrink-0" />}
            </React.Fragment>
          );
        })}
      </div>

      {/* Overlapping FG/BG Swatches */}
      <div className="pt-3 pb-2 flex flex-col items-center shrink-0 border-t border-white/[0.07] w-[36px]">
        <div className="relative w-[32px] h-[32px]">
          <button
            type="button"
            onClick={onFocusColorPanel}
            title={`Background Color (${backgroundColor})`}
            className="absolute right-0 bottom-0 w-[20px] h-[20px] rounded-[4px] ring-1 ring-white/30 shadow-sm cursor-pointer"
            style={{ backgroundColor }}
          />
          <button
            type="button"
            onClick={onFocusColorPanel}
            title={`Foreground Color (${foregroundColor})`}
            className="absolute left-0 top-0 w-[21px] h-[21px] rounded-[4px] ring-[1.5px] ring-white shadow-md cursor-pointer"
            style={{ backgroundColor: foregroundColor }}
          />
          <button
            type="button"
            onClick={onSwapColors}
            title="Swap Colors (X)"
            aria-label="Swap foreground and background colors"
            className="absolute -right-[4px] -top-[3px] w-3.5 h-3.5 rounded-full bg-[#242427] flex items-center justify-center text-[#b0b0ba] hover:text-white cursor-pointer"
          >
            <ArrowLeftRight className="w-2.5 h-2.5" />
          </button>
          <button
            type="button"
            onClick={onResetColors}
            title="Reset Default Black & White (D)"
            aria-label="Reset colors to black and white"
            className="absolute -left-[3px] -bottom-[3px] w-3.5 h-3.5 flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100"
          >
            <span className="relative w-2.5 h-2.5 block">
              <span className="absolute right-0 bottom-0 w-1.5 h-1.5 rounded-[1px] bg-white" />
              <span className="absolute left-0 top-0 w-1.5 h-1.5 rounded-[1px] bg-[#141416] ring-1 ring-white/80" />
            </span>
          </button>
        </div>
      </div>

      <PhotoToolFlyout
        open={Boolean(flyout)}
        tool={flyout?.tool ?? null}
        anchorRect={flyout?.rect ?? null}
        options={flyoutOptions}
        activeOptionId={flyoutActiveId}
        onSelect={handleSelectFlyoutOption}
        onClose={() => setFlyout(null)}
      />
    </aside>
  );
};
