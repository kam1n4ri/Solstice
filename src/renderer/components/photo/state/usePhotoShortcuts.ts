import { useEffect } from 'react';
import { PhotoToolId } from '@shared/types/photo';

interface ShortcutHandlers {
  activeTool: PhotoToolId;
  setActiveTool: (tool: PhotoToolId) => void;
  setSpacePanning: (active: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onOpen: () => void;
  onNewCanvas: () => void;
  onExport: () => void;
  onFitView: () => void;
  onZoom100: () => void;
  onZoomStep: (delta: number) => void;
  onToggleRulers: () => void;
  onSwapColors: () => void;
  onResetColors: () => void;
  onSetLayerOpacity: (opacity: number) => void;
  onNudgeLayer: (dx: number, dy: number) => void;
  onDeleteSelectedLayer: () => void;
  onSelectAll?: () => void;
  onDeselect?: () => void;
  onInvertSelection?: () => void;
  onDuplicateSelection?: () => void;
  onStepBrushSize?: (delta: number) => void;
  hasSelection?: boolean;
  hasPenDraft?: boolean;
  onPenCommit?: () => void;
  onPenUndoPoint?: () => void;
  onPenCancel?: () => void;
}

function isTypingInField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function usePhotoShortcuts(h: ShortcutHandlers): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingInField(e.target)) return;
      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        h.setSpacePanning(true);
        return;
      }

      if (mod) {
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          h.onUndo();
          return;
        }
        if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          h.onRedo();
          return;
        }
        if (key === 's') {
          e.preventDefault();
          h.onSave();
          return;
        }
        if (key === 'o') {
          e.preventDefault();
          h.onOpen();
          return;
        }
        if (key === 'n') {
          e.preventDefault();
          h.onNewCanvas();
          return;
        }
        if (key === 'e') {
          e.preventDefault();
          h.onExport();
          return;
        }
        if (key === '0') {
          e.preventDefault();
          h.onFitView();
          return;
        }
        if (key === '1') {
          e.preventDefault();
          h.onZoom100();
          return;
        }
        if (key === '=' || key === '+') {
          e.preventDefault();
          h.onZoomStep(1.25);
          return;
        }
        if (key === '-') {
          e.preventDefault();
          h.onZoomStep(0.8);
          return;
        }
        if (key === 'r') {
          e.preventDefault();
          h.onToggleRulers();
          return;
        }
        if (key === 'a') {
          e.preventDefault();
          h.onSelectAll?.();
          return;
        }
        if (key === 'd') {
          e.preventDefault();
          h.onDeselect?.();
          return;
        }
        if (key === 'i' && e.shiftKey) {
          e.preventDefault();
          h.onInvertSelection?.();
          return;
        }
        if (key === 'j') {
          e.preventDefault();
          h.onDuplicateSelection?.();
          return;
        }
        return;
      }

      // Single-key tool & studio shortcuts (matching Image #1 & Affinity)
      if (key === 'v') h.setActiveTool('move');
      else if (key === 'm') h.setActiveTool('marquee');
      else if (key === 'l') h.setActiveTool('lasso');
      else if (key === 'w') h.setActiveTool('wand');
      else if (key === 'j') h.setActiveTool('heal');
      else if (key === 'b') h.setActiveTool('brush');
      else if (key === 's') h.setActiveTool('clone');
      else if (key === 'e') h.setActiveTool('eraser');
      else if (key === 'r') h.setActiveTool('blur');
      else if (key === 'p') h.setActiveTool('pen');
      else if (key === 'c') h.setActiveTool('crop');
      else if (key === 'i') h.setActiveTool('eyedropper');
      else if (key === 'g') h.setActiveTool('gradient');
      else if (key === 't') h.setActiveTool('type');
      else if (key === 'u') h.setActiveTool('shape');
      else if (key === 'a') h.setActiveTool('ai');
      else if (key === 'h') h.setActiveTool('hand');
      else if (key === 'z') h.setActiveTool('zoom');
      else if (key === '[') h.onStepBrushSize?.(-8);
      else if (key === ']') h.onStepBrushSize?.(8);
      else if (e.key === 'Enter' && h.hasPenDraft) {
        e.preventDefault();
        h.onPenCommit?.();
      } else if (e.key === 'Escape' && h.hasPenDraft) {
        e.preventDefault();
        h.onPenCancel?.();
      } else if (e.key === 'Escape' && h.hasSelection) {
        e.preventDefault();
        h.onDeselect?.();
      }
      else if (key === 'x') h.onSwapColors();
      else if (key === 'd') h.onResetColors();
      else if (key >= '0' && key <= '9') {
        const pct = key === '0' ? 100 : Number(key) * 10;
        h.onSetLayerOpacity(pct);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        h.onNudgeLayer(e.shiftKey ? -10 : -1, 0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        h.onNudgeLayer(e.shiftKey ? 10 : 1, 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        h.onNudgeLayer(0, e.shiftKey ? -10 : -1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        h.onNudgeLayer(0, e.shiftKey ? 10 : 1);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (h.hasPenDraft) h.onPenUndoPoint?.();
        else h.onDeleteSelectedLayer();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        h.setSpacePanning(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [h]);
}
