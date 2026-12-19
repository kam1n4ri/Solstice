import React, { useState, useRef, useEffect } from 'react';
import { Editor } from '@tiptap/react';
import { Pencil, Eye, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ToolbarModesProps {
  editor: Editor | null;
  isEditable?: boolean;
  onSetEditable?: (editable: boolean) => void;
  isHeaderHidden?: boolean;
  onToggleHeader?: () => void;
}

export const ToolbarModes: React.FC<ToolbarModesProps> = ({
  editor,
  isEditable: isEditableProp,
  onSetEditable,
  isHeaderHidden = false,
  onToggleHeader,
}) => {
  const [showModesMenu, setShowModesMenu] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowModesMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowModesMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  if (!editor) return null;

  const isEditable = isEditableProp ?? editor.isEditable;

  return (
    <div ref={containerRef} className="flex items-center gap-1 shrink-0 ml-auto pl-2">
      {/* Editing / Viewing Mode Dropdown */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowModesMenu((prev) => !prev)}
          title="Document Mode"
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          {isEditable ? (
            <>
              <Pencil className="h-3.5 w-3.5 text-on-surface" />
              <span className="hidden md:inline">Editing</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 text-slate-400" />
              <span className="hidden md:inline">Viewing</span>
            </>
          )}
          <ChevronDown className="h-2.5 w-2.5 opacity-60" />
        </button>

        {showModesMenu && (
          <div className="absolute right-0 top-full mt-1.5 p-1.5 w-48 bg-white/95 dark:bg-[#1c1d21]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-white/[0.08] rounded-2xl shadow-[0_18px_40px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.48)] z-50 text-xs flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
            <button
              type="button"
              onClick={() => {
                editor.setEditable(true);
                onSetEditable?.(true);
                setShowModesMenu(false);
              }}
              className={cn(
                'w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer',
                isEditable ? 'bg-slate-900/[0.07] dark:bg-white/[0.10] text-on-surface font-medium' : 'text-on-surface-variant hover:text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07]'
              )}
            >
              <Pencil className="h-3.5 w-3.5 mt-0.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <div>
                <div className="font-medium">Editing</div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">Edit document directly</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                editor.setEditable(false);
                onSetEditable?.(false);
                setShowModesMenu(false);
              }}
              className={cn(
                'w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer',
                !isEditable ? 'bg-slate-900/[0.07] dark:bg-white/[0.10] text-on-surface font-medium' : 'text-on-surface-variant hover:text-on-surface hover:bg-slate-100/80 dark:hover:bg-white/[0.07]'
              )}
            >
              <Eye className="h-3.5 w-3.5 mt-0.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <div>
                <div className="font-medium">Viewing</div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500">Read or print only</div>
              </div>
            </button>
          </div>
        )}
      </div>

      {/* Collapse / Expand Header Chevron */}
      <button
        type="button"
        onClick={onToggleHeader}
        title={isHeaderHidden ? 'Show menus' : 'Hide menus (full screen)'}
        className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
      >
        {isHeaderHidden ? (
          <ChevronDown className="h-3.5 w-3.5" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5" />
        )}
      </button>
    </div>
  );
};
