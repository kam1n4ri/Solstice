import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { PhotoToolId } from '@shared/types/photo';
import { PhotoToolIcon } from './PhotoToolIcons';
import { cn } from '@/lib/utils';

export interface ToolFlyoutOption {
  id: string;
  label: string;
  subtitle?: string;
}

interface PhotoToolFlyoutProps {
  open: boolean;
  tool: PhotoToolId | null;
  anchorRect: DOMRect | null;
  options: ToolFlyoutOption[];
  activeOptionId: string;
  onSelect: (optionId: string) => void;
  onClose: () => void;
}

/** Photoshop-style borderless matte side sub-menu popping directly to the right of a tool button. */
export const PhotoToolFlyout: React.FC<PhotoToolFlyoutProps> = ({
  open,
  tool,
  anchorRect,
  options,
  activeOptionId,
  onSelect,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (menuRef.current?.contains(target)) return;
      if (target?.closest('[data-photo-tool-rail="true"]')) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const estimatedHeight = options.length * 42 + 12;
  const top = anchorRect
    ? Math.max(54, Math.min(window.innerHeight - estimatedHeight - 12, anchorRect.top - 4))
    : 100;
  const left = anchorRect ? anchorRect.right + 12 : 64;

  return createPortal(
    <AnimatePresence>
      {open && tool && anchorRect && options.length > 0 && (
        <motion.div
          ref={menuRef}
          initial={{ opacity: 0, x: -6, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -5, scale: 0.97 }}
          transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
          style={{ position: 'fixed', top, left }}
          className="z-[95] min-w-[192px] p-1.5 rounded-[11px] bg-[#27272c] shadow-[0_16px_40px_rgba(0,0,0,0.55)]"
        >
          <div className="flex flex-col gap-0.5">
            {options.map((opt) => {
              const isSelected = opt.id === activeOptionId;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelect(opt.id);
                    onClose();
                  }}
                  className={cn(
                    'w-full px-2.5 py-2 rounded-[7px] flex items-center gap-2.5 text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[#3a3a43] text-white'
                      : 'text-[#d4d4de] hover:text-white hover:bg-[#32323a]'
                  )}
                >
                  <PhotoToolIcon
                    tool={tool}
                    variant={opt.id}
                    className="w-[17px] h-[17px] shrink-0 text-[#e4e4ec]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-medium leading-tight truncate">
                      {opt.label}
                    </div>
                    {opt.subtitle && (
                      <div className="text-[10.5px] text-[#8d8d9a] leading-tight mt-0.5 truncate">
                        {opt.subtitle}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
