import React, { useState, useEffect } from 'react';
import { Editor } from '@tiptap/react';
import { AnimatePresence, motion } from 'motion/react';
import { ListTree, PanelLeftClose } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DocsOutlineSidebarProps {
  editor: Editor | null;
  isOpen: boolean;
  onClose: () => void;
}

interface HeadingItem {
  id: string;
  level: number;
  text: string;
  pos: number;
}

/** Framed sliding Document Outline drawer matching PDF Reader's monochrome left sidebar. */
export const DocsOutlineSidebar: React.FC<DocsOutlineSidebarProps> = ({
  editor,
  isOpen,
  onClose,
}) => {
  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [activePos, setActivePos] = useState<number | null>(null);

  useEffect(() => {
    if (!editor) return;

    const extractHeadings = () => {
      const items: HeadingItem[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading') {
          const text = node.textContent.trim();
          if (text) {
            items.push({
              id: `heading-${pos}`,
              level: node.attrs.level || 1,
              text,
              pos,
            });
          }
        }
      });
      setHeadings(items);

      const cursorPos = editor.state.selection.from;
      let current: number | null = null;
      for (const item of items) {
        if (item.pos <= cursorPos) current = item.pos;
        else break;
      }
      setActivePos(current);
    };

    const syncActiveHeading = () => {
      const cursorPos = editor.state.selection.from;
      let current: number | null = null;
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading' && node.textContent.trim() && pos <= cursorPos) {
          current = pos;
        }
      });
      setActivePos(current);
    };

    extractHeadings();
    editor.on('update', extractHeadings);
    editor.on('selectionUpdate', syncActiveHeading);

    return () => {
      editor.off('update', extractHeadings);
      editor.off('selectionUpdate', syncActiveHeading);
    };
  }, [editor]);

  const handleHeadingClick = (pos: number) => {
    if (!editor) return;
    setActivePos(pos);
    editor.chain().focus().setTextSelection(pos + 1).run();

    try {
      const domNode = editor.view.nodeDOM(pos) as HTMLElement | null;
      if (domNode && typeof domNode.scrollIntoView === 'function') {
        domNode.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const coords = editor.view.coordsAtPos(pos + 1);
      const scrollContainer = document.querySelector('.DocsEditor-scroll');
      if (coords && scrollContainer) {
        const containerRect = scrollContainer.getBoundingClientRect();
        const targetY =
          scrollContainer.scrollTop + (coords.top - containerRect.top) - containerRect.height / 3;
        scrollContainer.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
      }
    } catch {
      editor.chain().scrollIntoView().run();
    }
  };

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 256, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          className="h-full shrink-0 overflow-hidden select-none print:hidden pl-3 py-2"
        >
          <div className="w-60 h-full rounded-2xl bg-surface-container-lowest dark:bg-[#1c1d21] border border-outline-variant/25 dark:border-white/[0.06] shadow-[0_1px_4px_rgba(15,23,42,0.04)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.32)] flex flex-col overflow-hidden text-on-surface-variant">
            {/* Drawer Header */}
            <div className="h-11 px-3.5 border-b border-slate-900/[0.055] dark:border-white/[0.06] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
                <ListTree className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                <span>Outline</span>
                {headings.length > 0 && (
                  <span className="text-[11px] font-normal text-slate-400 dark:text-slate-500">
                    {headings.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                title="Hide outline"
                className="p-1.5 rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] text-slate-400 hover:text-on-surface transition-colors cursor-pointer"
              >
                <PanelLeftClose className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Heading List */}
            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
              {headings.length === 0 ? (
                <div className="text-xs text-slate-400 dark:text-slate-500 px-3 py-8 text-center leading-relaxed">
                  No headings yet.
                  <br />
                  Add H1, H2, or H3 headings to jump through your document.
                </div>
              ) : (
                headings.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => handleHeadingClick(h.pos)}
                    className={cn(
                      'w-full text-left rounded-xl px-2.5 py-1.5 text-xs truncate transition-colors flex items-center gap-2 cursor-pointer',
                      activePos === h.pos
                        ? 'bg-slate-900/[0.07] dark:bg-white/[0.10] text-on-surface font-medium'
                        : 'hover:bg-slate-900/[0.045] dark:hover:bg-white/[0.06] hover:text-on-surface',
                      h.level === 1 && 'font-semibold text-on-surface',
                      h.level === 2 && 'pl-5 text-on-surface-variant',
                      h.level === 3 && 'pl-8 text-slate-400 dark:text-slate-500 text-[11px]'
                    )}
                  >
                    <span className="shrink-0 text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                      H{h.level}
                    </span>
                    <span className="truncate">{h.text}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
