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
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
        >
          {isEditable ? (
            <>
              <Pencil className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span className="hidden md:inline">Editing</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 text-outline" />
              <span className="hidden md:inline">Viewing</span>
            </>
          )}
          <ChevronDown className="h-2.5 w-2.5 opacity-60" />
        </button>

        {showModesMenu && (
          <div className="absolute right-0 top-full mt-1.5 p-1 w-48 bg-surface-container-lowest/95 backdrop-blur-md border border-outline-variant/30 rounded-xl shadow-lg z-50 text-xs flex flex-col gap-0.5 animate-in fade-in duration-100">
            <button
              type="button"
              onClick={() => {
                editor.setEditable(true);
                onSetEditable?.(true);
                setShowModesMenu(false);
              }}
              className={cn(
                'w-full flex items-start gap-2.5 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer',
                isEditable ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-700/90 dark:text-blue-300 font-medium' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              )}
            >
              <Pencil className="h-3.5 w-3.5 mt-0.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <div>
                <div className="font-medium">Editing</div>
                <div className="text-[10px] text-outline">Edit document directly</div>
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
                'w-full flex items-start gap-2.5 px-3 py-2 rounded-lg text-left transition-colors cursor-pointer',
                !isEditable ? 'bg-blue-50/80 dark:bg-blue-950/40 text-blue-700/90 dark:text-blue-300 font-medium' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              )}
            >
              <Eye className="h-3.5 w-3.5 mt-0.5 text-outline shrink-0" />
              <div>
                <div className="font-medium">Viewing</div>
                <div className="text-[10px] text-outline">Read or print only</div>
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
        className="p-1.5 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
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
