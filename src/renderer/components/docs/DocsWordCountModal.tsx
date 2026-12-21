import React, { useEffect } from 'react';
import { Editor } from '@tiptap/react';
import { X, FileText } from 'lucide-react';

interface DocsWordCountModalProps {
  isOpen: boolean;
  onClose: () => void;
  editor: Editor | null;
  showLiveWordCount: boolean;
  onToggleLiveWordCount: (enabled: boolean) => void;
}

export const DocsWordCountModal: React.FC<DocsWordCountModalProps> = ({
  isOpen,
  onClose,
  editor,
  showLiveWordCount,
  onToggleLiveWordCount,
}) => {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Total document metrics
  const text = editor ? editor.getText() : '';
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s+/g, '').length;

  let paragraphs = 0;
  if (editor) {
    editor.state.doc.descendants((node) => {
      if (node.isTextblock && node.textContent.trim().length > 0) {
        paragraphs++;
      }
    });
  }
  if (paragraphs === 0 && text.trim().length > 0) {
    paragraphs = text.split(/\n+/).filter(Boolean).length;
  }

  const readingTime = words === 0 ? 0 : Math.max(1, Math.ceil(words / 200));

  // Selection metrics
  const hasSelection = Boolean(editor && !editor.state.selection.empty);
  let selectedWords = 0;
  let selectedCharacters = 0;
  let selectedCharactersNoSpaces = 0;
  let selectedParagraphs = 0;

  if (editor && hasSelection) {
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, '\n');
    selectedWords = selectedText.trim() ? selectedText.trim().split(/\s+/).length : 0;
    selectedCharacters = selectedText.length;
    selectedCharactersNoSpaces = selectedText.replace(/\s+/g, '').length;

    editor.state.doc.nodesBetween(from, to, (node) => {
      if (node.isTextblock && node.textContent.trim().length > 0) {
        selectedParagraphs++;
      }
    });
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 dark:bg-black/55 backdrop-blur-[2px] animate-in fade-in duration-150"
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-900/[0.08] dark:border-transparent bg-white dark:bg-[#252529] p-5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65)] text-on-surface animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant/15 dark:border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#f6f8fb] dark:bg-[#2e2e34] text-slate-600 dark:text-slate-300 flex items-center justify-center">
              <FileText className="h-4 w-4" />
            </div>
            <h3 className="text-sm font-semibold text-on-surface">Word count</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-surface-container/70 text-outline hover:text-on-surface transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Statistics Grid */}
        {hasSelection ? (
          <div className="py-4 space-y-2.5 font-mono text-xs">
            <div className="grid grid-cols-3 text-[11px] font-sans font-medium text-outline pb-1 border-b border-outline-variant/15">
              <span>Metric</span>
              <span className="text-right text-blue-600 dark:text-blue-400 font-semibold">Selection</span>
              <span className="text-right text-on-surface-variant">Total</span>
            </div>
            <div className="grid grid-cols-3 items-center py-1 border-b border-outline-variant/15">
              <span className="text-on-surface-variant font-sans">Words</span>
              <span className="text-right font-semibold text-blue-600 dark:text-blue-400">{selectedWords.toLocaleString()}</span>
              <span className="text-right font-semibold text-on-surface">{words.toLocaleString()}</span>
            </div>
            <div className="grid grid-cols-3 items-center py-1 border-b border-outline-variant/15">
              <span className="text-on-surface-variant font-sans">Characters</span>
              <span className="text-right font-semibold text-blue-600 dark:text-blue-400">{selectedCharacters.toLocaleString()}</span>
              <span className="text-right font-semibold text-on-surface">{characters.toLocaleString()}</span>
            </div>
            <div className="grid grid-cols-3 items-center py-1 border-b border-outline-variant/15">
              <span className="text-on-surface-variant font-sans">Excl. spaces</span>
              <span className="text-right font-semibold text-blue-600 dark:text-blue-400">{selectedCharactersNoSpaces.toLocaleString()}</span>
              <span className="text-right font-semibold text-on-surface">{charactersNoSpaces.toLocaleString()}</span>
            </div>
            <div className="grid grid-cols-3 items-center py-1 border-b border-outline-variant/15">
              <span className="text-on-surface-variant font-sans">Paragraphs</span>
              <span className="text-right font-semibold text-blue-600 dark:text-blue-400">{selectedParagraphs.toLocaleString()}</span>
              <span className="text-right font-semibold text-on-surface">{paragraphs.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-on-surface-variant font-sans">Reading time</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400 text-sm">~{readingTime} min</span>
            </div>
          </div>
        ) : (
          <div className="py-4 space-y-2.5 font-mono text-xs">
            <div className="flex justify-between items-center py-1 border-b border-outline-variant/15">
              <span className="text-on-surface-variant font-sans">Words</span>
              <span className="font-semibold text-on-surface text-sm">{words.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-outline-variant/15">
              <span className="text-on-surface-variant font-sans">Characters</span>
              <span className="font-semibold text-on-surface text-sm">{characters.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-outline-variant/15">
              <span className="text-on-surface-variant font-sans">Characters (excluding spaces)</span>
              <span className="font-semibold text-on-surface text-sm">
                {charactersNoSpaces.toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-outline-variant/15">
              <span className="text-on-surface-variant font-sans">Paragraphs</span>
              <span className="font-semibold text-on-surface text-sm">{paragraphs.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-on-surface-variant font-sans">Reading time</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400 text-sm">~{readingTime} min</span>
            </div>
          </div>
        )}

        {/* Live Pill Toggle & Actions */}
        <div className="pt-3 border-t border-outline-variant/15 flex flex-col gap-4">
          <label className="flex items-center gap-2.5 text-xs text-on-surface-variant cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showLiveWordCount}
              onChange={(e) => onToggleLiveWordCount(e.target.checked)}
              className="rounded border-outline-variant text-blue-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
            />
            <span>Display word count in footer</span>
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-xl text-xs font-medium bg-[#141416] dark:bg-[#f1f3f7] hover:opacity-90 text-white dark:text-[#141416] active:scale-[0.98] transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
