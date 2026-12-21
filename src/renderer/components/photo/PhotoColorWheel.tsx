import React, { useEffect, useRef, useState } from 'react';
import { PhotoScrubInput } from './PhotoScrubInput';

interface PhotoColorWheelProps {
  foregroundColor: string;
  backgroundColor: string;
  targetLabel?: string;
  singleSwatch?: boolean;
  onChangeForeground: (hex: string, commit?: boolean) => void;
  onChangeBackground: (hex: string) => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  if (c.length === 3) {
    return [parseInt(c[0] + c[0], 16), parseInt(c[1] + c[1], 16), parseInt(c[2] + c[2], 16)];
  }
  return [
    parseInt(c.slice(0, 2), 16) || 0,
    parseInt(c.slice(2, 4), 16) || 0,
    parseInt(c.slice(4, 6), 16) || 0,
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 1e-5) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max < 1e-5 ? 0 : (d / max) * 100;
  const v = max * 100;
  return [h, s, v];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const sn = s / 100;
  const vn = v / 100;
  const c = vn * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = vn - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

const SWATCHES = ['#ffffff', '#e4e4e7', '#71717a', '#18181b', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6'];

/** Affinity-inspired HSV Color Wheel + inner Saturation/Value square with crisp handles. */
export const PhotoColorWheel: React.FC<PhotoColorWheelProps> = ({
  foregroundColor,
  backgroundColor,
  targetLabel,
  singleSwatch = false,
  onChangeForeground,
  onChangeBackground,
}) => {
  const [slot, setSlot] = useState<'fg' | 'bg'>('fg');
  const activeHex = slot === 'fg' ? foregroundColor : backgroundColor;
  const setActiveHex = (hex: string, commit = false) => {
    if (slot === 'fg') onChangeForeground(hex, commit);
    else onChangeBackground(hex);
  };

  const [r, g, b] = hexToRgb(activeHex);
  const [h, s, v] = rgbToHsv(r, g, b);
  const [hexDraft, setHexDraft] = useState(activeHex.toUpperCase());

  const wheelCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragModeRef = useRef<'ring' | 'sv' | null>(null);

  useEffect(() => {
    setHexDraft(activeHex.toUpperCase());
  }, [activeHex]);

  const size = 166;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 78;
  const innerR = 62;
  const boxHalf = 39;

  useEffect(() => {
    const canvas = wheelCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    // Draw smooth HSV Hue Ring
    for (let deg = 0; deg < 360; deg += 1) {
      const a0 = ((deg - 1) * Math.PI) / 180;
      const a1 = ((deg + 1.2) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, a0, a1);
      ctx.arc(cx, cy, innerR, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = `hsl(${deg}, 100%, 50%)`;
      ctx.fill();
    }

    // Inner SV Square
    const bx = cx - boxHalf;
    const by = cy - boxHalf;
    const bw = boxHalf * 2;
    ctx.fillStyle = `hsl(${h}, 100%, 50%)`;
    ctx.fillRect(bx, by, bw, bw);

    const whiteGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
    whiteGrad.addColorStop(0, '#ffffff');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(bx, by, bw, bw);

    const blackGrad = ctx.createLinearGradient(bx, by, bx, by + bw);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, '#000000');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(bx, by, bw, bw);

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bw - 1);

    // Hue ring marker
    const hRad = (h * Math.PI) / 180;
    const midR = (outerR + innerR) / 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(hRad) * midR, cy + Math.sin(hRad) * midR, 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // SV marker
    const sx = bx + (s / 100) * bw;
    const sy = by + (1 - v / 100) * bw;
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }, [h, s, v]);

  const lastDraggedHexRef = useRef<string | null>(null);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const rect = wheelCanvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (dragModeRef.current === 'ring') {
      let deg = (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      const [nr, ng, nb] = hsvToRgb(deg, s, v);
      const hex = rgbToHex(nr, ng, nb);
      lastDraggedHexRef.current = hex;
      setActiveHex(hex, false);
    } else if (dragModeRef.current === 'sv') {
      const bx = cx - boxHalf;
      const by = cy - boxHalf;
      const bw = boxHalf * 2;
      const ns = Math.max(0, Math.min(100, ((x - bx) / bw) * 100));
      const nv = Math.max(0, Math.min(100, (1 - (y - by) / bw) * 100));
      const [nr, ng, nb] = hsvToRgb(h, ns, nv);
      const hex = rgbToHex(nr, ng, nb);
      lastDraggedHexRef.current = hex;
      setActiveHex(hex, false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const rect = wheelCanvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const dist = Math.hypot(x - cx, y - cy);
    if (dist >= innerR - 4 && dist <= outerR + 6) {
      dragModeRef.current = 'ring';
    } else if (Math.abs(x - cx) <= boxHalf + 4 && Math.abs(y - cy) <= boxHalf + 4) {
      dragModeRef.current = 'sv';
    } else {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  };

  return (
    <div className="p-3.5 space-y-3 text-[11.5px]">
      {targetLabel && (
        <div className="text-[11px] text-[#9a9aa6] flex items-center justify-between">
          <span>Editing</span>
          <span className="text-[#dcdce4] font-medium truncate max-w-[170px]">{targetLabel}</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSlot('fg')}
            className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${slot === 'fg' ? 'border-white scale-105' : 'border-[#141416]'}`}
            style={{ backgroundColor: foregroundColor }}
            title="Foreground Color"
          />
          {!singleSwatch && (
            <button
              type="button"
              onClick={() => setSlot('bg')}
              className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${slot === 'bg' ? 'border-white scale-105' : 'border-[#141416]'}`}
              style={{ backgroundColor: backgroundColor }}
              title="Background Color"
            />
          )}
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[#7a7a84]">#</span>
          <input
            type="text"
            value={hexDraft.replace('#', '')}
            onChange={(e) => setHexDraft(e.target.value)}
            onBlur={() => {
              const cleaned = hexDraft.replace(/[^0-9a-fA-F]/g, '');
              if (cleaned.length === 6) setActiveHex(`#${cleaned.toLowerCase()}`, true);
              else setHexDraft(activeHex.toUpperCase());
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            className="photo-input-field photo-tabular w-[62px] h-[22px] px-1.5 text-[11px] uppercase"
          />
        </div>
      </div>

      {/* HSV Wheel */}
      <div className="flex justify-center">
        <canvas
          ref={wheelCanvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={(e) => dragModeRef.current && updateFromPointer(e.clientX, e.clientY)}
          onPointerUp={() => {
            if (dragModeRef.current && lastDraggedHexRef.current) {
              setActiveHex(lastDraggedHexRef.current, true);
              lastDraggedHexRef.current = null;
            }
            dragModeRef.current = null;
          }}
          style={{ width: size, height: size }}
          className="cursor-crosshair block"
        />
      </div>

      {/* H / S / V numeric readouts */}
      <div className="grid grid-cols-3 gap-1.5">
        <PhotoScrubInput
          label="H"
          value={Math.round(h)}
          min={0}
          max={359}
          onChange={(nh) => {
            const [nr, ng, nb] = hsvToRgb(nh, s, v);
            setActiveHex(rgbToHex(nr, ng, nb), false);
          }}
          onCommit={(nh) => {
            const [nr, ng, nb] = hsvToRgb(nh, s, v);
            setActiveHex(rgbToHex(nr, ng, nb), true);
          }}
          inputWidthClass="w-[48px]"
        />
        <PhotoScrubInput
          label="S"
          value={Math.round(s)}
          min={0}
          max={100}
          onChange={(ns) => {
            const [nr, ng, nb] = hsvToRgb(h, ns, v);
            setActiveHex(rgbToHex(nr, ng, nb), false);
          }}
          onCommit={(ns) => {
            const [nr, ng, nb] = hsvToRgb(h, ns, v);
            setActiveHex(rgbToHex(nr, ng, nb), true);
          }}
          inputWidthClass="w-[48px]"
        />
        <PhotoScrubInput
          label="V"
          value={Math.round(v)}
          min={0}
          max={100}
          onChange={(nv) => {
            const [nr, ng, nb] = hsvToRgb(h, s, nv);
            setActiveHex(rgbToHex(nr, ng, nb), false);
          }}
          onCommit={(nv) => {
            const [nr, ng, nb] = hsvToRgb(h, s, nv);
            setActiveHex(rgbToHex(nr, ng, nb), true);
          }}
          inputWidthClass="w-[48px]"
        />
      </div>

      {/* Quick Swatches */}
      <div className="grid grid-cols-6 gap-1.5 pt-1">
        {SWATCHES.map((sw) => (
          <button
            key={sw}
            type="button"
            onClick={() => setActiveHex(sw, true)}
            style={{ backgroundColor: sw }}
            title={sw}
            className="h-5 rounded-[4px] hover:scale-105 transition-transform cursor-pointer"
          />
        ))}
      </div>
    </div>
  );
};
