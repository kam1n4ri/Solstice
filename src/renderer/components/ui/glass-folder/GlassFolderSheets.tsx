import * as React from 'react';
import { ArtCanvas } from './glassFolderArt';
import { ArtPreset, ArtRecipe, fanSlot, hashString, rng } from './glassFolderPresets';

export type FolderFile = {
  name: string;
  meta?: string;
  art?: ArtPreset | ArtRecipe;
  image?: string;
  href?: string;
};

interface GlassFolderSheetsProps {
  filesRef: React.RefObject<HTMLDivElement>;
  label: string;
  visible: FolderFile[];
  start: number;
  ids: number[];
  dropped: number | null;
  onClearDrop: () => void;
  density: number;
  onFileSelect?: (file: FolderFile, index: number) => void;
}

const SHEET_W = 272;
const SHEET_H = 184;

export const GlassFolderSheets: React.FC<GlassFolderSheetsProps> = ({
  filesRef,
  label,
  visible,
  start,
  ids,
  dropped,
  onClearDrop,
  density,
  onFileSelect,
}) => (
  <div ref={filesRef} className="gf-files" role="list" aria-label={`${label} contents`}>
    {visible.map((file, v) => {
      const id = ids[start + v] ?? v;
      const slot = fanSlot(v, visible.length);
      const jitter = rng(hashString(file.name) + id);
      const picture = !!(file.art || file.image);
      const inner = (
        <>
          {picture ? (
            file.image ? (
              <img
                className="gf-sheet-art"
                src={file.image}
                alt=""
                width={SHEET_W}
                height={SHEET_H}
                draggable={false}
              />
            ) : (
              <ArtCanvas
                className="gf-sheet-art"
                art={file.art as ArtPreset | ArtRecipe}
                seed={hashString(file.name) % 997}
                w={SHEET_W}
                h={SHEET_H}
                density={Math.min(density, 1.25)}
                priority={1}
              />
            )
          ) : (
            <span className="gf-lines" aria-hidden="true">
              <i style={{ width: '86%' }} />
              <i style={{ width: '92%' }} />
              <i style={{ width: '64%' }} />
              <i style={{ width: '88%' }} />
              <i style={{ width: '42%' }} />
            </span>
          )}
          <span className="gf-sheet-head">
            <span className="gf-sheet-name">{file.name}</span>
            {file.meta ? <span className="gf-sheet-meta">{file.meta}</span> : null}
          </span>
        </>
      );
      const common = {
        className: `gf-sheet${picture ? ' gf-sheet--art' : ''}${id === dropped ? ' gf-sheet--drop' : ''}`,
        style: {
          '--gf-slot': slot,
          '--gf-depth': visible.length - 1 - v,
          '--gf-jx': `${((jitter() - 0.5) * 10).toFixed(2)}px`,
          '--gf-jr': `${((jitter() - 0.5) * 3.2).toFixed(2)}deg`,
          zIndex: v + 1,
        } as React.CSSProperties,
        onAnimationEnd: id === dropped ? onClearDrop : undefined,
      };
      return (
        <div key={id} role="listitem" className="gf-sheet-slot">
          {file.href ? (
            <a {...common} href={file.href} onClick={() => onFileSelect?.(file, start + v)}>
              {inner}
            </a>
          ) : (
            <button {...common} type="button" onClick={() => onFileSelect?.(file, start + v)}>
              {inner}
            </button>
          )}
        </div>
      );
    })}
  </div>
);
