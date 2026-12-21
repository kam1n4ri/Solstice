import React, { useEffect, useRef } from 'react';
import { PenTool, Highlighter, Type, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PdfPenOptionsPanel } from './PdfPenOptionsPanel';
import { PdfHighlighterOptionsPanel } from './PdfHighlighterOptionsPanel';
import { PdfTextOptionsPanel } from './PdfTextOptionsPanel';

interface PdfToolOptionsPopoverProps {
  isOpen: boolean;
  tool: 'pen' | 'highlight' | 'text';
  highlightColor: string;
  onSelectHighlightColor: (color: string) => void;
  penColor: string;
  onSelectPenColor: (color: string) => void;
  penWidth: number;
  onSelectPenWidth: (width: number) => void;
  textColor?: string;
  onSelectTextColor?: (color: string) => void;
  textSize?: number;
  onSelectTextSize?: (size: number) => void;
  onClose: () => void;
}

/** Motion-animated popover panel for Highlighter, Text Style, and Pen Settings. */
export const PdfToolOptionsPopover: React.FC<PdfToolOptionsPopoverProps> = ({
  isOpen,
  tool,
  highlightColor,
  onSelectHighlightColor,
  penColor,
  onSelectPenColor,
  penWidth,
  onSelectPenWidth,
  textColor = '#141416',
  onSelectTextColor,
  textSize = 14,
  onSelectTextSize,
  onClose,
}) => {
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-popover="pdf-tool-options"]')) return;
      if (popoverRef.current && !popoverRef.current.contains(target)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown, true);
    }, 20);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, onClose]);

  const title =
    tool === 'pen' ? 'Pen Settings' : tool === 'highlight' ? 'Highlighter' : 'Text Style';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={popoverRef}
          data-popover="pdf-tool-options"
          initial={{ opacity: 0, y: -6, scale: 0.96, x: '-50%' }}
          animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
          exit={{ opacity: 0, y: -4, scale: 0.96, x: '-50%' }}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute top-full mt-2.5 left-1/2 w-60 bg-white dark:bg-[#28282d] rounded-2xl border border-slate-900/[0.07] dark:border-transparent shadow-[0_16px_38px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.58)] p-3 text-xs select-none z-50 font-sans"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-900/[0.06] dark:border-white/[0.07]">
            <div className="flex items-center gap-1.5 text-on-surface font-semibold text-xs">
              {tool === 'pen' && <PenTool className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />}
              {tool === 'highlight' && <Highlighter className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />}
              {tool === 'text' && <Type className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />}
              <span>{title}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-on-surface hover:bg-[#f6f8fb] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
              title="Close (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {tool === 'pen' ? (
            <PdfPenOptionsPanel
              penColor={penColor}
              onSelectPenColor={onSelectPenColor}
              penWidth={penWidth}
              onSelectPenWidth={onSelectPenWidth}
            />
          ) : tool === 'highlight' ? (
            <PdfHighlighterOptionsPanel
              highlightColor={highlightColor}
              onSelectHighlightColor={onSelectHighlightColor}
            />
          ) : (
            <PdfTextOptionsPanel
              textColor={textColor}
              onSelectTextColor={onSelectTextColor || (() => {})}
              textSize={textSize}
              onSelectTextSize={onSelectTextSize || (() => {})}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
