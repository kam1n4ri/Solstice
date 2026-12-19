import React from 'react';
import { Editor } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { AlignLeft, AlignCenter, AlignRight, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DocsImageBubbleMenuProps {
  editor: Editor | null;
}

const SIZE_PRESETS = [
  { label: '25%', value: '25%' },
  { label: '50%', value: '50%' },
  { label: '75%', value: '75%' },
  { label: '100%', value: '100%' },
];

export const DocsImageBubbleMenu: React.FC<DocsImageBubbleMenuProps> = ({ editor }) => {
  if (!editor) return null;

  const currentAttrs = editor.getAttributes('image');
  const currentWidth = currentAttrs.width || '100%';
  const currentAlign = currentAttrs.alignment || 'center';

  const handleSetWidth = (width: string) => {
    editor.chain().focus().updateAttributes('image', { width }).run();
  };

  const handleSetAlign = (alignment: 'left' | 'center' | 'right') => {
    editor.chain().focus().updateAttributes('image', { alignment }).run();
  };

  const handleDelete = () => {
    editor.chain().focus().deleteSelection().run();
  };

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="imageBubbleMenu"
      shouldShow={(props) => Boolean(props?.editor?.isActive('image'))}
      options={{
        placement: 'top',
        offset: 8,
      }}
    >
      <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-[#1c1d21]/95 backdrop-blur-xl border border-outline-variant/25 dark:border-white/[0.08] shadow-[0_14px_34px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.48)] text-xs text-on-surface-variant z-50 animate-in fade-in duration-100 select-none">
        {/* Size Presets */}
        <div className="flex items-center gap-0.5">
          {SIZE_PRESETS.map((preset) => {
            const isActive = currentWidth === preset.value;
            return (
              <button
                key={preset.value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleSetWidth(preset.value)}
                title={`Resize to ${preset.label}`}
                className={cn(
                  'px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer',
                  isActive
                    ? 'bg-slate-900/[0.09] dark:bg-white/[0.13] text-on-surface font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="h-3.5 w-px bg-outline-variant/30 mx-1" />

        {/* Alignment */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSetAlign('left')}
            title="Align Left"
            className={cn(
              'p-1 rounded-md transition-colors cursor-pointer',
              currentAlign === 'left'
                ? 'bg-slate-900/[0.09] dark:bg-white/[0.13] text-on-surface'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
            )}
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSetAlign('center')}
            title="Align Center"
            className={cn(
              'p-1 rounded-md transition-colors cursor-pointer',
              currentAlign === 'center'
                ? 'bg-slate-900/[0.09] dark:bg-white/[0.13] text-on-surface'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
            )}
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSetAlign('right')}
            title="Align Right"
            className={cn(
              'p-1 rounded-md transition-colors cursor-pointer',
              currentAlign === 'right'
                ? 'bg-slate-900/[0.09] dark:bg-white/[0.13] text-on-surface'
                : 'text-on-surface-variant hover:text-on-surface hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
            )}
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="h-3.5 w-px bg-outline-variant/30 mx-1" />

        {/* Delete */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleDelete}
          title="Delete image"
          className="p-1 rounded-md text-outline hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/80 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </BubbleMenu>
  );
};
