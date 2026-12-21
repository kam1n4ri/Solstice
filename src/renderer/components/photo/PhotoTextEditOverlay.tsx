import React, { useEffect, useRef } from 'react';
import { PhotoLayer } from '@shared/types/photo';
import { PhotoCamera } from './engine/photoMatrixUtils';

interface PhotoTextEditOverlayProps {
  layer: PhotoLayer;
  camera: PhotoCamera;
  onChangeText: (text: string) => void;
  onCommit: () => void;
}

/**
 * Crisp inline on-canvas text editor:
 * - GPU temporarily hides this layer while editing (zero double-text ghosting!)
 * - Auto-expands smoothly with the text (zero clipping or hidden scrolled lines!)
 * - Mount focus guard prevents the creation click from immediately closing the editor.
 */
export const PhotoTextEditOverlay: React.FC<PhotoTextEditOverlayProps> = ({
  layer,
  camera,
  onChangeText,
  onCommit,
}) => {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const mountedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    mountedAtRef.current = Date.now();
    const raf = requestAnimationFrame(() => {
      const el = areaRef.current;
      if (!el) return;
      el.focus();
      el.select();
    });
    return () => cancelAnimationFrame(raf);
  }, [layer.id]);

  if (layer.kind !== 'text' || !layer.textData) return null;

  const td = layer.textData;
  const t = layer.transform;
  const screenW = Math.max(96, t.width * camera.zoom + 16);
  const screenH = Math.max(36, t.height * camera.zoom + 8);

  return (
    <div
      style={{
        left: camera.panX + t.x * camera.zoom,
        top: camera.panY + t.y * camera.zoom,
        width: screenW,
        height: screenH,
        transform: `rotate(${t.rotation}deg)`,
        transformOrigin: 'center center',
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute z-30"
    >
      <textarea
        ref={areaRef}
        value={td.text}
        placeholder="Type text..."
        wrap="off"
        onChange={(e) => onChangeText(e.target.value)}
        onBlur={() => {
          // Guard against pointerup immediately after click-to-create blurring the input
          if (Date.now() - mountedAtRef.current < 160) {
            requestAnimationFrame(() => areaRef.current?.focus());
            return;
          }
          onCommit();
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key === 'Enter')) {
            e.preventDefault();
            onCommit();
          }
        }}
        style={{
          fontFamily: `"${td.fontFamily}", Inter, sans-serif`,
          fontWeight: td.fontWeight,
          fontStyle: td.italic ? 'italic' : 'normal',
          fontSize: `${Math.max(8, td.fontSize * camera.zoom)}px`,
          lineHeight: td.lineHeight,
          letterSpacing: `${td.letterSpacing * camera.zoom}px`,
          textAlign: td.align,
          color: td.color,
          caretColor: '#baa4eb',
        }}
        className="w-full h-full resize-none overflow-hidden bg-transparent border border-dashed border-[#9b81d4] rounded-[4px] outline-none p-0 m-0 whitespace-pre"
      />
    </div>
  );
};
