import React, { useEffect } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FlipHorizontal,
  FlipVertical,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react';
import { PhotoLayer } from './engine/photoTypes';

interface PhotoContextMenuProps {
  x: number;
  y: number;
  layer: PhotoLayer;
  canDelete: boolean;
  onClose: () => void;
  onMove: (dir: 'up' | 'down') => void;
  onDuplicate: () => void;
  onFlip: (axis: 'x' | 'y') => void;
  onToggleLock: () => void;
  onDelete: () => void;
}

export const PhotoContextMenu: React.FC<PhotoContextMenuProps> = ({
  x,
  y,
  layer,
  canDelete,
  onClose,
  onMove,
  onDuplicate,
  onFlip,
  onToggleLock,
  onDelete,
}) => {
  useEffect(() => {
    const onDown = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const left = Math.min(x, window.innerWidth - 200);
  const top = Math.min(y, window.innerHeight - 250);

  return (
    <div
      style={{ left, top }}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-50 w-48 rounded-2xl bg-surface-container-lowest/95 dark:bg-surface-container/95 backdrop-blur-md border border-outline-variant/30 dark:border-white/[0.1] shadow-2xl p-1.5 text-xs text-on-surface select-none animate-in fade-in zoom-in-95 duration-100"
    >
      <button
        type="button"
        onClick={() => { onMove('up'); onClose(); }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-surface-container dark:hover:bg-white/[0.07] cursor-pointer text-left"
      >
        <ArrowUp className="w-3.5 h-3.5 text-outline" />
        <span>Bring forward</span>
      </button>
      <button
        type="button"
        onClick={() => { onMove('down'); onClose(); }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-surface-container dark:hover:bg-white/[0.07] cursor-pointer text-left"
      >
        <ArrowDown className="w-3.5 h-3.5 text-outline" />
        <span>Send backward</span>
      </button>
      <div className="h-px bg-outline-variant/20 dark:bg-white/[0.08] my-1" />
      <button
        type="button"
        onClick={() => { onFlip('x'); onClose(); }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-surface-container dark:hover:bg-white/[0.07] cursor-pointer text-left"
      >
        <FlipHorizontal className="w-3.5 h-3.5 text-outline" />
        <span>Flip horizontal</span>
      </button>
      <button
        type="button"
        onClick={() => { onFlip('y'); onClose(); }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-surface-container dark:hover:bg-white/[0.07] cursor-pointer text-left"
      >
        <FlipVertical className="w-3.5 h-3.5 text-outline" />
        <span>Flip vertical</span>
      </button>
      <button
        type="button"
        onClick={() => { onDuplicate(); onClose(); }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-surface-container dark:hover:bg-white/[0.07] cursor-pointer text-left"
      >
        <Copy className="w-3.5 h-3.5 text-outline" />
        <span>Duplicate</span>
      </button>
      <button
        type="button"
        onClick={() => { onToggleLock(); onClose(); }}
        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-fuchsia-50/75 dark:hover:bg-fuchsia-950/40 hover:text-fuchsia-800 dark:hover:text-fuchsia-200 cursor-pointer text-left"
      >
        {layer.locked ? <Unlock className="w-3.5 h-3.5 text-outline" /> : <Lock className="w-3.5 h-3.5 text-outline" />}
        <span>{layer.locked ? 'Unlock layer' : 'Lock layer'}</span>
      </button>
      {canDelete && (
        <>
          <div className="h-px bg-outline-variant/20 dark:bg-white/[0.08] my-1" />
          <button
            type="button"
            onClick={() => { onDelete(); onClose(); }}
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50/75 dark:hover:bg-rose-950/40 cursor-pointer text-left"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete layer</span>
          </button>
        </>
      )}
    </div>
  );
};
