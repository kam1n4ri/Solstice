import React from 'react';
import { Editor } from '@tiptap/react';
import { DocsWordCountModal } from './DocsWordCountModal';
import { DocsLinkModal, DocsImageModal } from './DocsInsertModals';

interface DocsViewModalsProps {
  editor: Editor | null;
  showWordCountModal: boolean;
  onCloseWordCount: () => void;
  showLiveWordCount: boolean;
  onToggleLiveWordCount: (val: boolean) => void;
  showLinkModal: boolean;
  onCloseLink: () => void;
  showImageModal: boolean;
  onCloseImage: () => void;
}

/** Finds the display text of the link under a collapsed cursor without mutating selection. */
function getActiveLinkText(editor: Editor): string {
  const { $from } = editor.state.selection;
  const linkType = editor.schema.marks.link;
  if (!linkType) return '';
  const parent = $from.parent;
  const offset = $from.parentOffset;
  let pos = 0;
  for (let i = 0; i < parent.childCount; i++) {
    const child = parent.child(i);
    const start = pos;
    const end = pos + child.nodeSize;
    if (offset >= start && offset <= end && child.marks.some((m) => m.type === linkType)) {
      return child.text || '';
    }
    pos = end;
  }
  return '';
}

export const DocsViewModals: React.FC<DocsViewModalsProps> = ({
  editor,
  showWordCountModal,
  onCloseWordCount,
  showLiveWordCount,
  onToggleLiveWordCount,
  showLinkModal,
  onCloseLink,
  showImageModal,
  onCloseImage,
}) => {
  const isInLink = Boolean(editor?.isActive('link'));
  const hasSelection = Boolean(editor && !editor.state.selection.empty);
  const selectedText = editor
    ? hasSelection
      ? editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to)
      : isInLink
      ? getActiveLinkText(editor)
      : ''
    : '';

  const handleSaveLink = (url: string, text?: string) => {
    if (!editor || !editor.isEditable) return;
    const label = text?.trim() || url;
    const { empty } = editor.state.selection;

    if (empty && isInLink) {
      if (text?.trim() && text.trim() !== selectedText) {
        editor
          .chain()
          .focus()
          .extendMarkRange('link')
          .insertContent({
            type: 'text',
            text: label,
            marks: [{ type: 'link', attrs: { href: url } }],
          })
          .run();
      } else {
        editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
      }
      return;
    }

    if (empty) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: label,
          marks: [{ type: 'link', attrs: { href: url } }],
        })
        .run();
    } else if (text?.trim() && text.trim() !== selectedText) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: label,
          marks: [{ type: 'link', attrs: { href: url } }],
        })
        .run();
    } else {
      editor.chain().focus().setLink({ href: url }).run();
    }
  };

  return (
    <>
      <DocsWordCountModal
        isOpen={showWordCountModal}
        onClose={onCloseWordCount}
        editor={editor}
        showLiveWordCount={showLiveWordCount}
        onToggleLiveWordCount={onToggleLiveWordCount}
      />
      <DocsLinkModal
        isOpen={showLinkModal}
        onClose={onCloseLink}
        initialUrl={editor?.getAttributes('link').href || ''}
        initialText={selectedText}
        onSave={handleSaveLink}
        onRemove={() => editor?.chain().focus().extendMarkRange('link').unsetLink().run()}
      />
      <DocsImageModal
        isOpen={showImageModal}
        onClose={onCloseImage}
        onInsert={(src) => {
          if (editor?.isEditable) {
            editor.chain().focus().setImage({ src }).run();
          }
        }}
      />
    </>
  );
};
