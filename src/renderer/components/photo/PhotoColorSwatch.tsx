import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PhotoColorWheel } from './PhotoColorWheel';
import { cn } from '@/lib/utils';

interface PhotoColorSwatchProps {
  value: string;
  onChange: (hex: string, commit?: boolean) => void;
  title?: string;
  label?: string;
  className?: string;
}

/**
 * Custom Solstice Photo color swatch + floating HSV Color Wheel popover.
 * Replaces native OS <input type="color"> dialogs so every color control matches the studio.
 */
export const PhotoColorSwatch: React.FC<PhotoColorSwatchProps> = ({
  value,
  onChange,
  title = 'Pick Color',
  label,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const popW = 248;
  const popH = 340;

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    let left = rect.left - popW - 10;
    if (left < 10) {
      left = Math.min(window.innerWidth - popW - 10, Math.max(10, rect.right - popW));
    }
    let top = rect.top - 24;
    if (top + popH > window.innerHeight - 10) {
      top = Math.max(10, window.innerHeight - popH - 10);
    }
    if (top < 10) top = 10;
    setPos({ left, top });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || popRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={title}
        className={cn(
          'w-7 h-6 rounded-[6px] shrink-0 cursor-pointer ring-1 ring-white/20 hover:ring-white/45 transition-all shadow-inner',
          open && 'ring-[#baa4eb] scale-105',
          className
        )}
        style={{ backgroundColor: value }}
      />

      {open &&
        createPortal(
          <div
            ref={popRef}
            style={{ left: pos.left, top: pos.top, width: popW }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="fixed z-[120] rounded-[13px] bg-[#242428] shadow-[0_18px_48px_rgba(0,0,0,0.72)] ring-1 ring-black/60 overflow-hidden"
          >
            <PhotoColorWheel
              foregroundColor={value}
              backgroundColor="#18181b"
              targetLabel={label || title}
              singleSwatch
              onChangeForeground={(hex, commit) => onChange(hex, commit)}
              onChangeBackground={() => {}}
            />
          </div>,
          document.body
        )}
    </>
  );
};
