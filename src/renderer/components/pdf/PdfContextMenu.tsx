import React, { useEffect } from 'react';
import { Copy } from 'lucide-react';

interface PdfContextMenuProps {
  position: { x: number; y: number; text: string } | null;
  onClose: () => void;
}

export const PdfContextMenu: React.FC<PdfContextMenuProps> = ({ position, onClose }) => {
  useEffect(() => {
    if (!position) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [position, onClose]);

  if (!position) return null;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(position.text);
    onClose();
  };

  // Keep menu inside screen boundaries
  const menuWidth = 140;
  const menuHeight = 44;
  const left = Math.min(window.innerWidth - menuWidth - 12, Math.max(8, position.x));
  const top = Math.min(window.innerHeight - menuHeight - 12, Math.max(8, position.y));

  return (
    <div
      style={{ left: `${left}px`, top: `${top}px` }}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed z-50 min-w-[144px] bg-white/95 dark:bg-[#1c1d21]/95 backdrop-blur-xl rounded-2xl border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_18px_40px_-10px_rgba(15,23,42,0.20)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.48)] p-1.5 text-xs font-sans animate-in fade-in zoom-in-95 duration-100 select-none"
    >
      <button
        type="button"
        onClick={handleCopy}
        className="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-xl text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07] transition-colors cursor-pointer text-left font-medium"
      >
        <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span className="flex-1">Copy</span>
        <span className="text-[10px] text-slate-400 font-mono tracking-tight">Ctrl+C</span>
      </button>
    </div>
  );
};
