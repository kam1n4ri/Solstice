import React, { useState, useEffect } from 'react';
import { Editor } from '@tiptap/react';
import { cn } from '@/lib/utils';
import { ToolbarHistory } from './toolbar/ToolbarHistory';
import { ToolbarTypography } from './toolbar/ToolbarTypography';
import { ToolbarLayout } from './toolbar/ToolbarLayout';
import { ToolbarModes } from './toolbar/ToolbarModes';

export interface DocsToolbarProps {
  editor: Editor | null;
  zoomLevel?: number;
  onChangeZoom?: (zoom: number) => void;
  onOpenLinkModal?: () => void;
  onOpenImageModal?: () => void;
  onPrint?: () => void;
  isHeaderHidden?: boolean;
  onToggleHeader?: () => void;
  onOpenFindReplace?: () => void;
}

export const DocsToolbar: React.FC<DocsToolbarProps> = ({
  editor,
  zoomLevel,
  onChangeZoom,
  onOpenLinkModal,
  onOpenImageModal,
  onPrint,
  isHeaderHidden,
  onToggleHeader,
  onOpenFindReplace,
}) => {
  const [isEditable, setIsEditable] = useState(editor?.isEditable ?? true);
  const [, setSelectionTick] = useState(0);

  useEffect(() => {
    if (!editor) return;
    setIsEditable(editor.isEditable);
    const syncToolbar = () => {
      setIsEditable(editor.isEditable);
      setSelectionTick((t) => (t + 1) % 100000);
    };
    editor.on('update', syncToolbar);
    editor.on('selectionUpdate', syncToolbar);
    editor.on('transaction', syncToolbar);
    return () => {
      editor.off('update', syncToolbar);
      editor.off('selectionUpdate', syncToolbar);
      editor.off('transaction', syncToolbar);
    };
  }, [editor]);

  if (!editor) {
    return <div className="h-11 bg-[#f6f8fb] dark:bg-[#0e0f12]" />;
  }

  return (
    <div className="bg-[#f6f8fb] dark:bg-[#0e0f12] px-4 py-1.5 select-none shrink-0 z-20 print:hidden">
      {/* Crisp elevated floating toolbar matching Hub & PDF controls */}
      <div className="flex items-center justify-between w-full bg-surface-container-lowest dark:bg-[#1c1d21] px-2.5 py-1 rounded-2xl border border-outline-variant/25 dark:border-white/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.05)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.03)] relative overflow-visible">
        <div className="flex items-center gap-1 min-w-0 overflow-visible">
          <ToolbarHistory
            editor={editor}
            isEditable={isEditable}
            zoomLevel={zoomLevel}
            onChangeZoom={onChangeZoom}
            onPrint={onPrint}
            onSearchMenus={onOpenFindReplace}
          />

          <div className="h-4 w-px bg-slate-900/[0.08] dark:bg-white/[0.08] mx-0.5 shrink-0" />

          {/* Formatting Controls Container - disabled when in Viewing mode */}
          <div
            className={cn(
              'flex items-center gap-1 min-w-0 overflow-visible transition-opacity duration-150',
              !isEditable && 'opacity-40 pointer-events-none'
            )}
            aria-disabled={!isEditable}
          >
            <ToolbarTypography editor={editor} />

            <div className="h-4 w-px bg-slate-900/[0.08] dark:bg-white/[0.08] mx-0.5 shrink-0" />

            <ToolbarLayout
              editor={editor}
              onOpenLinkModal={onOpenLinkModal}
              onOpenImageModal={onOpenImageModal}
            />
          </div>
        </div>

        <ToolbarModes
          editor={editor}
          isEditable={isEditable}
          onSetEditable={setIsEditable}
          isHeaderHidden={isHeaderHidden}
          onToggleHeader={onToggleHeader}
        />
      </div>
    </div>
  );
};
