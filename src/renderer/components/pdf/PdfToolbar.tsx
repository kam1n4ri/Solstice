import React, { useState, useEffect, useRef } from 'react';
import {
  Eraser,
  Highlighter,
  Maximize2,
  MousePointer,
  PenTool,
  Redo2,
  RotateCw,
  Search,
  TextCursorInput,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { motion } from 'motion/react';
import { AnnotationTool, HIGHLIGHT_COLORS } from './annotations/PdfAnnotationTypes';
import { PdfToolOptionsPopover } from './annotations/PdfToolOptionsPopover';
import { PdfPageNavigator } from './PdfPageNavigator';
import { cn } from '@/lib/utils';

interface PdfToolbarProps {
  scale: number;
  onZoomChange: (scale: number) => void;
  onFitWidth?: () => void;
  onRotate: () => void;
  isSearchOpen?: boolean;
  onToggleSearch?: () => void;
  activeTool: AnnotationTool;
  onSelectTool: (tool: AnnotationTool) => void;
  highlightColor: string;
  onSelectHighlightColor: (color: string) => void;
  penColor: string;
  onSelectPenColor: (color: string) => void;
  penWidth: number;
  onSelectPenWidth: (width: number) => void;
  textColor: string;
  onSelectTextColor: (color: string) => void;
  textSize: number;
  onSelectTextSize: (size: number) => void;
  onUndo: () => void;
  canUndo: boolean;
  onRedo: () => void;
  canRedo: boolean;
  currentPage: number;
  numPages: number;
  onPageChange: (pageNumber: number) => void;
}

const iconBtn = (active: boolean) =>
  cn(
    'w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer relative active:scale-[0.94] z-10',
    active
      ? 'text-[#141416] dark:text-white'
      : 'text-slate-500 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07]'
  );

/** Floating monochrome Reader/Editor dock with gliding spring tool indicator and contextual popovers. */
export const PdfToolbar: React.FC<PdfToolbarProps> = (props) => {
  const {
    scale, onZoomChange, onFitWidth, onRotate, isSearchOpen, onToggleSearch,
    activeTool, onSelectTool, highlightColor, onSelectHighlightColor,
    penColor, onSelectPenColor, penWidth, onSelectPenWidth,
    textColor, onSelectTextColor, textSize, onSelectTextSize,
    onUndo, canUndo, onRedo, canRedo, currentPage, numPages, onPageChange,
  } = props;

  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const prevToolRef = useRef(activeTool);

  useEffect(() => {
    if (prevToolRef.current !== activeTool) {
      setIsOptionsOpen(activeTool === 'pen' || activeTool === 'highlight' || activeTool === 'text');
      prevToolRef.current = activeTool;
    }
  }, [activeTool]);

  const handleOptionToolClick = (tool: 'pen' | 'highlight' | 'text') => {
    if (activeTool !== tool) {
      onSelectTool(tool);
      setIsOptionsOpen(true);
    } else {
      setIsOptionsOpen((prev) => !prev);
    }
  };

  const activeHighlightSolid =
    HIGHLIGHT_COLORS.find((c) => c.color === highlightColor)?.solid || '#d97706';

  const tools: Array<{
    id: AnnotationTool;
    label: string;
    icon: typeof MousePointer;
    dot?: string;
    hasOptions?: boolean;
  }> = [
    { id: 'select', label: 'Select Text (V)', icon: MousePointer },
    { id: 'edit-text', label: 'Edit Existing Text (I)', icon: TextCursorInput },
    { id: 'highlight', label: 'Highlight (H)', icon: Highlighter, dot: activeHighlightSolid, hasOptions: true },
    { id: 'text', label: 'Add Text Note (T)', icon: Type, dot: textColor, hasOptions: true },
    { id: 'pen', label: 'Draw (P)', icon: PenTool, dot: penColor, hasOptions: true },
    { id: 'eraser', label: 'Erase Annotations (E)', icon: Eraser },
  ];

  return (
    <div className="no-print absolute top-3 left-0 right-0 z-30 flex justify-center px-4 pointer-events-none select-none">
      <div className="pointer-events-auto bg-white/95 dark:bg-[#252529]/95 backdrop-blur-md border border-slate-900/[0.06] dark:border-transparent rounded-2xl px-2 py-1 flex items-center gap-0.5 shadow-[0_8px_28px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.52)] text-xs font-sans relative flex-wrap justify-center">
        <PdfPageNavigator currentPage={currentPage} numPages={numPages} onPageChange={onPageChange} />

        <div className="h-4 w-px bg-slate-900/[0.07] dark:bg-white/[0.07] mx-1.5" />

        {/* Tool Group with smooth gliding active pill */}
        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#f6f8fb]/80 dark:bg-[#1c1c20]">
          {tools.map((t) => {
            const Icon = t.icon;
            const isActive = activeTool === t.id;
            return (
              <div key={t.id} className="relative">
                <button
                  type="button"
                  onClick={() =>
                    t.hasOptions
                      ? handleOptionToolClick(t.id as 'pen' | 'highlight' | 'text')
                      : (onSelectTool(t.id), setIsOptionsOpen(false))
                  }
                  className={cn(
                    'w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer relative active:scale-[0.94] z-10',
                    isActive
                      ? 'text-[#141416] dark:text-white'
                      : 'text-slate-500 hover:text-on-surface'
                  )}
                  title={t.label}
                >
                  {isActive && (
                    <motion.span
                      layoutId="pdf-toolbar-active-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-xl bg-white dark:bg-[#35353d] shadow-[0_1px_3px_rgba(15,23,42,0.09)] dark:shadow-none -z-10"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5" />
                  {t.dot && (
                    <span
                      className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full transition-transform"
                      style={{ backgroundColor: t.dot }}
                    />
                  )}
                </button>

                {t.hasOptions && (
                  <PdfToolOptionsPopover
                    isOpen={isActive && isOptionsOpen}
                    tool={t.id as 'pen' | 'highlight' | 'text'}
                    highlightColor={highlightColor}
                    onSelectHighlightColor={onSelectHighlightColor}
                    penColor={penColor}
                    onSelectPenColor={onSelectPenColor}
                    penWidth={penWidth}
                    onSelectPenWidth={onSelectPenWidth}
                    textColor={textColor}
                    onSelectTextColor={onSelectTextColor}
                    textSize={textSize}
                    onSelectTextSize={onSelectTextSize}
                    onClose={() => setIsOptionsOpen(false)}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 ml-0.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            className={cn(iconBtn(false), 'disabled:opacity-25 disabled:hover:bg-transparent')}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            className={cn(iconBtn(false), 'disabled:opacity-25 disabled:hover:bg-transparent')}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-4 w-px bg-slate-900/[0.07] dark:bg-white/[0.09] mx-1.5" />

        {/* Zoom & Document View Controls */}
        <button
          type="button"
          onClick={() => onZoomChange(Math.max(0.4, scale - 0.15))}
          className={iconBtn(false)}
          title="Zoom Out"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(1.0)}
          className="text-[11px] font-mono font-semibold text-on-surface px-1.5 h-7 rounded-xl hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] min-w-[42px] text-center transition-colors cursor-pointer"
          title="Reset Zoom to 100%"
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(Math.min(3.0, scale + 0.15))}
          className={iconBtn(false)}
          title="Zoom In"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        {onFitWidth && (
          <button type="button" onClick={onFitWidth} className={iconBtn(false)} title="Fit to Width">
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}

        {onToggleSearch && (
          <button
            type="button"
            onClick={onToggleSearch}
            className={cn(
              iconBtn(Boolean(isSearchOpen)),
              isSearchOpen && 'bg-slate-900/[0.07] dark:bg-white/[0.12]'
            )}
            title="Find in Document (Ctrl+F)"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        )}

        <button type="button" onClick={onRotate} className={iconBtn(false)} title="Rotate 90° Clockwise">
          <RotateCw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
