"use client";

import * as React from 'react';
import { ArtCanvas, createArtJob } from './glass-folder/glassFolderArt';
import {
  ART_PRESETS,
  ArtPreset,
  ArtRecipe,
  fanSlot,
  FolderArt,
  hashString,
  hexToRgb,
  rng,
} from './glass-folder/glassFolderPresets';
import { GF_CSS } from './glass-folder/glassFolderCss';
import { FolderMenuItem, GlassFolderAction } from './glass-folder/GlassFolderMenu';
import { FolderFile, GlassFolderSheets } from './glass-folder/GlassFolderSheets';
import { useGlassFolderMotion } from './glass-folder/useGlassFolderMotion';

export { ART_PRESETS, createArtJob, fanSlot, hashString, hexToRgb, rng };
export type { ArtPreset, ArtRecipe, FolderArt, FolderFile, FolderMenuItem };

export type GlassFolderProps = {
  label?: string;
  meta?: string;
  tone?: 'light' | 'dark';
  art?: FolderArt;
  seed?: number;
  image?: string;
  files?: FolderFile[];
  action?: 'add' | 'more' | 'none';
  onAdd?: (files: FolderFile[]) => FolderFile | void;
  onFilesChange?: (files: FolderFile[]) => void;
  menu?: FolderMenuItem[];
  labelPlacement?: 'bottom-left' | 'top-left' | 'top-right';
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  dismissOnOutsideClick?: boolean;
  onFileSelect?: (file: FolderFile, index: number) => void;
  width?: number;
  appear?: boolean;
  appearDelay?: number;
  className?: string;
  style?: React.CSSProperties;
};

const W = 340;
const H = 272;
const HEADROOM = 54;
const FRONT_TOP = 74;
const FRONT_H = H - FRONT_TOP;
const MAX_VISIBLE = 4;

const BACK_PATH =
  'M0 56A22 22 0 0 1 22 34L146 34C170 34 172 0 198 0L318 0A22 22 0 0 1 340 22L340 250A22 22 0 0 1 318 272L22 272A22 22 0 0 1 0 250Z';
const FRONT_PATH =
  `M0 22A22 22 0 0 1 22 0L118 0C144 0 146 32 172 32L318 32A22 22 0 0 1 340 54L340 ${FRONT_H - 22}A22 22 0 0 1 318 ${FRONT_H}L22 ${FRONT_H}A22 22 0 0 1 0 ${FRONT_H - 22}Z`;

const SAMPLE_FILES: FolderFile[] = [
  { name: 'Cover — final', meta: 'PNG · 4.8 MB', art: 'ember' },
  { name: 'Moodboard', meta: '24 images', art: 'dusk' },
  { name: 'Brief.pdf', meta: 'PDF · 1.2 MB' },
];

export default function GlassFolder({
  label = 'My Files',
  meta,
  tone = 'light',
  art = 'aurora',
  seed = 3,
  image,
  files: initialFiles = SAMPLE_FILES,
  action = 'add',
  onAdd,
  onFilesChange,
  menu = [],
  labelPlacement = 'bottom-left',
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  dismissOnOutsideClick = true,
  onFileSelect,
  width = 340,
  appear = true,
  appearDelay = 0,
  className,
  style,
}: GlassFolderProps) {
  const uid = React.useId().replace(/:/g, '');
  const rootRef = React.useRef<HTMLDivElement>(null);
  const filesRef = React.useRef<HTMLDivElement>(null);
  const hitRef = React.useRef<HTMLButtonElement>(null);
  const keyRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const [files, setFiles] = React.useState<FolderFile[]>(initialFiles);
  const ids = React.useRef<number[]>(initialFiles.map((_, i) => i));
  const nextId = React.useRef(initialFiles.length);
  const [dropped, setDropped] = React.useState<number | null>(null);
  const [bump, setBump] = React.useState(0);

  React.useEffect(() => {
    setFiles(initialFiles);
    ids.current = initialFiles.map((_, i) => i);
    nextId.current = initialFiles.length;
  }, [initialFiles]);

  const [openState, setOpenState] = React.useState(defaultOpen);
  const open = openProp ?? openState;
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) setOpenState(next);
      onOpenChange?.(next);
    },
    [openProp, onOpenChange]
  );
  const [menuOpen, setMenuOpen] = React.useState(false);
  const entered = useGlassFolderMotion(rootRef, appear, appearDelay);

  const k = width / W;
  const density =
    Math.min(1.5, Math.max(1, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1)) * k;

  React.useEffect(() => {
    filesRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  React.useEffect(() => {
    if (!open && !menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (menuOpen) {
        setMenuOpen(false);
        keyRef.current?.focus();
      } else {
        setOpen(false);
        hitRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuOpen && !menuRef.current?.contains(t) && !keyRef.current?.contains(t)) setMenuOpen(false);
      if (dismissOnOutsideClick && open && !menuOpen && !rootRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, menuOpen, setOpen, dismissOnOutsideClick]);

  React.useEffect(() => {
    if (menuOpen) menuRef.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
  }, [menuOpen]);

  const addFile = () => {
    const made = onAdd?.(files);
    const file: FolderFile = made || { name: `Untitled ${files.length + 1}`, meta: 'Just now' };
    const next = [...files, file];
    const id = nextId.current++;
    ids.current = [...ids.current, id];
    setFiles(next);
    setDropped(id);
    setBump((b) => b + 1);
    onFilesChange?.(next);
  };

  const menuItems: FolderMenuItem[] =
    files.length > 0
      ? [{ label: open ? 'Close preview' : 'Preview files', onSelect: () => setOpen(!open) }, ...menu]
      : menu;

  const onMenuKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []);
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(items.length - 1);
    else if (e.key === 'Tab') setMenuOpen(false);
  };

  const start = Math.max(0, files.length - MAX_VISIBLE);
  const visible = files.slice(start);
  const count = files.length;
  const metaLine = meta ?? `${count}${count === 1 ? ' item' : ' items'}`;

  return (
    <div
      ref={rootRef}
      className={`gf-root${className ? ` ${className}` : ''}`}
      data-tone={tone}
      data-open={open || undefined}
      data-menu-open={menuOpen || undefined}
      data-entered={entered || undefined}
      data-place={labelPlacement}
      style={{ width, height: (H + HEADROOM) * k, ...style }}
    >
      <style>{GF_CSS}</style>
      <div className="gf-stage" style={{ transform: `translateY(${HEADROOM * k}px) scale(${k})` }}>
        <div className="gf-tilt">
          <div className="gf-shadow" aria-hidden="true" />
          <div className="gf-back" style={{ clipPath: `path('${BACK_PATH}')` }} aria-hidden="true">
            {image ? (
              <img className="gf-art" src={image} alt="" width={W + 24} height={H + 24} draggable={false} />
            ) : art !== 'none' ? (
              <ArtCanvas className="gf-art" art={art} seed={seed} w={W + 24} h={H + 24} density={density} priority={0} />
            ) : null}
            <div className="gf-back-sheen" />
          </div>
          <svg className="gf-rim gf-back-rim" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            <path d={BACK_PATH} />
          </svg>

          <div
            key={bump}
            className={`gf-front${bump ? ' gf-front--bump' : ''}`}
            style={{ clipPath: `path('${FRONT_PATH}')` }}
          >
            <div className="gf-tint" aria-hidden="true" />
            <div className="gf-spec" aria-hidden="true" />
            <svg className="gf-rim gf-front-rim" viewBox={`0 0 ${W} ${FRONT_H}`} aria-hidden="true">
              <defs>
                <linearGradient id={`gf-rim-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
                  <stop offset="0.35" stopColor="#fff" stopOpacity="0.35" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0.12" />
                </linearGradient>
              </defs>
              <path d={FRONT_PATH} stroke={`url(#gf-rim-${uid})`} />
            </svg>
            <button
              ref={hitRef}
              type="button"
              className="gf-hit"
              aria-expanded={open}
              aria-label={`${open ? 'Close ' : 'Open '}${label}, ${count}${count === 1 ? ' item' : ' items'}`}
              onClick={() => {
                setMenuOpen(false);
                setOpen(!open);
              }}
            />
            <div className="gf-label">
              <span className="gf-title">{label}</span>
              <span className="gf-meta" key={metaLine}>
                {metaLine}
              </span>
            </div>
          </div>

          <GlassFolderSheets
            filesRef={filesRef}
            label={label}
            visible={visible}
            start={start}
            ids={ids.current}
            dropped={dropped}
            onClearDrop={() => setDropped(null)}
            density={density}
            onFileSelect={onFileSelect}
          />
        </div>
      </div>

      <GlassFolderAction
        uid={uid}
        label={label}
        action={action}
        bump={bump}
        menuOpen={menuOpen}
        keyRef={keyRef}
        menuRef={menuRef}
        menuItems={menuItems}
        onAdd={addFile}
        onToggleMenu={() => setMenuOpen((m) => !m)}
        onCloseMenu={() => setMenuOpen(false)}
        onMenuKey={onMenuKey}
      />
    </div>
  );
}
