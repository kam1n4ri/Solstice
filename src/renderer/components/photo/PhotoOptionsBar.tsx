import React from 'react';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowLeftRight,
  Check,
  RotateCw,
  X,
} from 'lucide-react';
import {
  PhotoGradientData,
  PhotoLayer,
  PhotoShapeKind,
  PhotoTextStyle,
  PhotoToolId,
} from '@shared/types/photo';
import { FlipHorizontalIcon, FlipVerticalIcon, PhotoToolIcon } from './PhotoToolIcons';
import { PhotoScrubInput } from './PhotoScrubInput';
import { PhotoCheckbox, PhotoDropdown } from './PhotoControls';
import { PhotoColorSwatch } from './PhotoColorSwatch';
import { PhotoAiBarProps, PhotoAiOptionsBar } from './PhotoAiOptionsBar';
import { PhotoFontOption } from './state/usePhotoFonts';
import { AlignAxis } from './state/photoLayerOps';
import { SelectionCombineMode } from './engine/photoSelectionEngine';

export interface CropDraftState {
  x: number;
  y: number;
  width: number;
  height: number;
  straightenDeg: number;
  aspect: string;
  showThirds: boolean;
}

interface PhotoOptionsBarProps {
  activeTool: PhotoToolId;
  activeShapeKind: PhotoShapeKind;
  activeGradientKind: 'linear' | 'radial';
  selectedLayer: PhotoLayer | null;
  fonts: PhotoFontOption[];
  autoSelect: boolean;
  showTransformControls: boolean;
  showRulers: boolean;
  sampledHex: string | null;
  sampledRgb: [number, number, number] | null;
  cropDraft: CropDraftState | null;
  onToggleAutoSelect: (v: boolean) => void;
  onToggleTransformControls: (v: boolean) => void;
  onToggleRulers: (v: boolean) => void;
  onAlignLayer: (axis: AlignAxis) => void;
  onFlipLayer: (axis: 'x' | 'y') => void;
  onRotate90: () => void;
  onUpdateCropDraft: (patch: Partial<CropDraftState>) => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onResetCrop: () => void;
  onFitView: () => void;
  onZoom100: () => void;
  onUpdateTextStyle: (patch: Partial<PhotoTextStyle>, commit?: boolean) => void;
  onUpdateGradient: (patch: Partial<PhotoGradientData>, commit?: boolean) => void;
  onAddPresetGradient: (stops: PhotoGradientData['stops'], angle: number) => void;
  // Selection & Brush/Eraser Wave 2B controls
  hasSelection: boolean;
  marqueeShape: 'rect' | 'ellipse';
  selectionMode: SelectionCombineMode;
  selectionFeather: number;
  wandTolerance: number;
  wandContiguous: boolean;
  onChangeSelectionMode: (m: SelectionCombineMode) => void;
  onChangeSelectionFeather: (f: number) => void;
  onChangeWandTolerance: (t: number) => void;
  onToggleWandContiguous: (c: boolean) => void;
  onInvertSelection: () => void;
  onMaskFromSelection: () => void;
  onDuplicateSelection: () => void;
  onDeselect: () => void;
  brushSize: number;
  brushHardness: number;
  brushOpacity: number;
  brushColor: string;
  paintMaskMode: boolean;
  onChangeBrushSize: (v: number) => void;
  onChangeBrushHardness: (v: number) => void;
  onChangeBrushOpacity: (v: number) => void;
  onChangeBrushColor: (hex: string) => void;
  onTogglePaintMaskMode: (v: boolean) => void;
  // Retouch & Pen Wave 2C controls
  retouchSize: number;
  retouchStrength: number;
  blurBrushMode: 'blur' | 'sharpen';
  hasCloneSource: boolean;
  onChangeRetouchSize: (v: number) => void;
  onChangeRetouchStrength: (v: number) => void;
  penPointCount: number;
  penFillEnabled: boolean;
  penStrokeWidth: number;
  onTogglePenFill: (v: boolean) => void;
  onChangePenStrokeWidth: (v: number) => void;
  onPenCommitShape: () => void;
  onPenMakeSelection: () => void;
  onPenMakeMask: () => void;
  onPenClear: () => void;
  aiBarProps: PhotoAiBarProps;
}

const ASPECT_OPTIONS = [
  { value: 'free', label: 'Free' },
  { value: 'original', label: 'Original' },
  { value: '1:1', label: '1 : 1' },
  { value: '4:3', label: '4 : 3' },
  { value: '3:2', label: '3 : 2' },
  { value: '16:9', label: '16 : 9' },
  { value: '4:5', label: '4 : 5' },
];

const GRADIENT_PRESETS: Array<{ label: string; angle: number; stops: PhotoGradientData['stops'] }> = [
  { label: 'Dusk', angle: 180, stops: [{ offset: 0, color: '#2b2349', opacity: 1 }, { offset: 0.55, color: '#9c5070', opacity: 1 }, { offset: 1, color: '#f1b370', opacity: 1 }] },
  { label: 'Plum', angle: 135, stops: [{ offset: 0, color: '#2e2246', opacity: 1 }, { offset: 1, color: '#8f74c9', opacity: 1 }] },
  { label: 'Noir', angle: 180, stops: [{ offset: 0, color: '#0e0e11', opacity: 0 }, { offset: 1, color: '#0e0e11', opacity: 0.85 }] },
  { label: 'Mist', angle: 135, stops: [{ offset: 0, color: '#f4f4f6', opacity: 1 }, { offset: 1, color: '#b4b8c8', opacity: 1 }] },
];

export const PhotoOptionsBar: React.FC<PhotoOptionsBarProps> = ({
  activeTool,
  activeShapeKind,
  activeGradientKind,
  selectedLayer,
  fonts,
  autoSelect,
  showTransformControls,
  showRulers,
  sampledHex,
  sampledRgb,
  cropDraft,
  onToggleAutoSelect,
  onToggleTransformControls,
  onToggleRulers,
  onAlignLayer,
  onFlipLayer,
  onRotate90,
  onUpdateCropDraft,
  onApplyCrop,
  onCancelCrop,
  onResetCrop,
  onFitView,
  onZoom100,
  onUpdateTextStyle,
  onUpdateGradient,
  onAddPresetGradient,
  hasSelection,
  marqueeShape,
  selectionMode,
  selectionFeather,
  wandTolerance,
  wandContiguous,
  onChangeSelectionMode,
  onChangeSelectionFeather,
  onChangeWandTolerance,
  onToggleWandContiguous,
  onInvertSelection,
  onMaskFromSelection,
  onDuplicateSelection,
  onDeselect,
  brushSize,
  brushHardness,
  brushOpacity,
  brushColor,
  paintMaskMode,
  onChangeBrushSize,
  onChangeBrushHardness,
  onChangeBrushOpacity,
  onChangeBrushColor,
  onTogglePaintMaskMode,
  retouchSize,
  retouchStrength,
  blurBrushMode,
  hasCloneSource,
  onChangeRetouchSize,
  onChangeRetouchStrength,
  penPointCount,
  penFillEnabled,
  penStrokeWidth,
  onTogglePenFill,
  onChangePenStrokeWidth,
  onPenCommitShape,
  onPenMakeSelection,
  onPenMakeMask,
  onPenClear,
  aiBarProps,
}) => {
  const canTransform = Boolean(
    selectedLayer &&
      ['image', 'solid', 'text', 'shape', 'gradient'].includes(selectedLayer.kind) &&
      !selectedLayer.locked
  );
  const textData = selectedLayer?.kind === 'text' ? selectedLayer.textData : null;
  const gradData = selectedLayer?.kind === 'gradient' ? selectedLayer.gradientData : null;
  const effectiveGradKind = gradData?.gradientKind ?? activeGradientKind;

  const activeVariant =
    activeTool === 'shape'
      ? activeShapeKind
      : activeTool === 'marquee'
        ? marqueeShape
        : activeTool === 'blur'
          ? blurBrushMode
          : activeTool === 'gradient'
            ? effectiveGradKind
            : activeTool === 'ai'
              ? aiBarProps.activeAiTool
              : undefined;

  const activeToolLabel =
    activeTool === 'move'
      ? 'Transform'
      : activeTool === 'marquee'
        ? marqueeShape === 'ellipse'
          ? 'Ellipse Marquee'
          : 'Rect Marquee'
        : activeTool === 'heal'
          ? 'Spot Heal'
          : activeTool === 'blur'
            ? blurBrushMode === 'sharpen'
              ? 'Sharpen'
              : 'Blur Brush'
            : activeTool === 'shape'
              ? activeShapeKind === 'rect'
                ? 'Rectangle'
                : activeShapeKind === 'ellipse'
                  ? 'Ellipse'
                  : activeShapeKind === 'polygon'
                    ? 'Polygon'
                    : 'Line'
              : activeTool === 'gradient'
                ? effectiveGradKind === 'radial'
                  ? 'Radial Gradient'
                  : 'Linear Gradient'
                : activeTool === 'ai'
                  ? aiBarProps.activeAiTool === 'rembg'
                    ? 'Remove BG'
                    : 'AI Upscale'
                  : activeTool;

  return (
    <div className="h-[40px] shrink-0 bg-[#26262a] rounded-[12px] flex items-center px-3.5 gap-4 text-[12.5px] text-[#d2d2dc] overflow-x-auto photo-scroll">
      <div className="flex items-center gap-2 text-[#f4f4f7] font-medium shrink-0 pr-3 border-r border-white/[0.08]">
        <PhotoToolIcon tool={activeTool} variant={activeVariant} className="w-[17px] h-[17px] text-[#d0d0da]" />
        <span className="capitalize">{activeToolLabel}</span>
      </div>

      {activeTool === 'move' && (
        <>
          <PhotoCheckbox checked={autoSelect} label="Auto-Select" onChange={onToggleAutoSelect} />
          <PhotoCheckbox checked={showTransformControls} label="Show Transform Controls" onChange={onToggleTransformControls} />
          <div className="w-px h-4 bg-white/[0.08]" />
          <div className="flex items-center gap-0.5 shrink-0">
            {(
              [
                ['left', AlignStartVertical, 'Align Left'],
                ['center-x', AlignCenterVertical, 'Align Horizontal Center'],
                ['right', AlignEndVertical, 'Align Right'],
                ['top', AlignStartHorizontal, 'Align Top'],
                ['center-y', AlignCenterHorizontal, 'Align Vertical Center'],
                ['bottom', AlignEndHorizontal, 'Align Bottom'],
              ] as const
            ).map(([axis, Icon, title]) => (
              <button
                key={axis}
                type="button"
                disabled={!canTransform}
                onClick={() => onAlignLayer(axis)}
                title={title}
                className="h-[28px] w-[28px] rounded-[6px] inline-flex items-center justify-center text-[#b4b4be] hover:text-white hover:bg-[#35353b] disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>
          <div className="w-px h-4 bg-white/[0.08]" />
          <div className="flex items-center gap-0.5 shrink-0">
            <button type="button" disabled={!canTransform} onClick={() => onFlipLayer('x')} title="Flip Horizontal" className="h-[28px] w-[28px] rounded-[6px] inline-flex items-center justify-center text-[#b4b4be] hover:text-white hover:bg-[#35353b] disabled:opacity-25 cursor-pointer">
              <FlipHorizontalIcon className="w-4 h-4" />
            </button>
            <button type="button" disabled={!canTransform} onClick={() => onFlipLayer('y')} title="Flip Vertical" className="h-[28px] w-[28px] rounded-[6px] inline-flex items-center justify-center text-[#b4b4be] hover:text-white hover:bg-[#35353b] disabled:opacity-25 cursor-pointer">
              <FlipVerticalIcon className="w-4 h-4" />
            </button>
            <button type="button" disabled={!canTransform} onClick={onRotate90} title="Rotate 90° Clockwise" className="h-[28px] w-[28px] rounded-[6px] inline-flex items-center justify-center text-[#b4b4be] hover:text-white hover:bg-[#35353b] disabled:opacity-25 cursor-pointer">
              <RotateCw className="w-4 h-4" />
            </button>
          </div>
        </>
      )}

      {(activeTool === 'marquee' || activeTool === 'lasso' || activeTool === 'wand') && (
        <>
          <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[#1c1c1f] shrink-0">
            {(
              [
                ['replace', 'New'],
                ['add', 'Add'],
                ['subtract', 'Subtract'],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeSelectionMode(m)}
                className={`h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                  selectionMode === m ? 'bg-[#36363d] text-white' : 'text-[#9898a2] hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {activeTool === 'wand' && (
            <>
              <PhotoScrubInput
                label="Tolerance"
                value={wandTolerance}
                min={0}
                max={255}
                onChange={onChangeWandTolerance}
                inputWidthClass="w-[50px]"
              />
              <PhotoCheckbox
                checked={wandContiguous}
                label="Contiguous"
                onChange={onToggleWandContiguous}
              />
            </>
          )}

          <PhotoScrubInput
            label="Feather"
            value={selectionFeather}
            min={0}
            max={60}
            suffix="px"
            onChange={onChangeSelectionFeather}
            inputWidthClass="w-[46px]"
          />

          {hasSelection && (
            <div className="flex items-center gap-1.5 ml-auto shrink-0">
              <button type="button" onClick={onInvertSelection} title="Invert Selection (Ctrl+Shift+I)" className="photo-pill-control h-[26px] px-2.5 text-[11.5px] text-[#e2e2ea] cursor-pointer">
                Invert
              </button>
              <button type="button" onClick={onDuplicateSelection} title="Copy Selection to New Layer (Ctrl+J)" className="photo-pill-control h-[26px] px-2.5 text-[11.5px] text-[#e2e2ea] cursor-pointer">
                To Layer
              </button>
              <button type="button" onClick={onMaskFromSelection} title="Turn Selection into Non-Destructive Layer Mask" className="h-[26px] px-2.5 rounded-[7px] bg-[#624e94] hover:bg-[#705aa6] text-white text-[11.5px] font-medium cursor-pointer">
                Mask
              </button>
              <button type="button" onClick={onDeselect} title="Deselect (Ctrl+D)" className="h-[26px] px-2 rounded-[6px] text-[11.5px] text-[#9898a4] hover:text-white hover:bg-[#35353b] cursor-pointer">
                Deselect
              </button>
            </div>
          )}
        </>
      )}

      {(activeTool === 'brush' || activeTool === 'eraser') && (
        <>
          {activeTool === 'brush' && !paintMaskMode && (
            <PhotoColorSwatch
              value={brushColor}
              onChange={(hex) => onChangeBrushColor(hex)}
              title="Brush Color"
              className="w-6 h-6 rounded-[5px]"
            />
          )}
          <PhotoScrubInput
            label="Size"
            value={brushSize}
            min={2}
            max={400}
            suffix="px"
            onChange={onChangeBrushSize}
            inputWidthClass="w-[54px]"
          />
          <PhotoScrubInput
            label="Hardness"
            value={brushHardness}
            min={0}
            max={100}
            suffix="%"
            onChange={onChangeBrushHardness}
            inputWidthClass="w-[48px]"
          />
          <PhotoScrubInput
            label="Opacity"
            value={brushOpacity}
            min={1}
            max={100}
            suffix="%"
            onChange={onChangeBrushOpacity}
            inputWidthClass="w-[48px]"
          />
          <div className="w-px h-4 bg-white/[0.08]" />
          <button
            type="button"
            onClick={() => onTogglePaintMaskMode(!paintMaskMode)}
            title="Paint directly on the selected layer's non-destructive mask (White = Reveal, Black = Hide)"
            className={`h-[26px] px-2.5 rounded-[7px] text-[11.5px] font-medium transition-colors cursor-pointer shrink-0 ${
              paintMaskMode
                ? 'bg-[#624e94] text-white'
                : 'photo-pill-control text-[#d0d0da] hover:text-white'
            }`}
          >
            {paintMaskMode ? 'Painting Mask (X swap B/W)' : 'Paint Mask'}
          </button>
        </>
      )}

      {(activeTool === 'heal' || activeTool === 'clone' || activeTool === 'blur') && (
        <>
          <PhotoScrubInput
            label="Size"
            value={retouchSize}
            min={4}
            max={300}
            suffix="px"
            onChange={onChangeRetouchSize}
            inputWidthClass="w-[54px]"
          />

          <PhotoScrubInput
            label={activeTool === 'clone' ? 'Opacity' : 'Strength'}
            value={retouchStrength}
            min={10}
            max={100}
            suffix="%"
            onChange={onChangeRetouchStrength}
            inputWidthClass="w-[50px]"
          />

          <span className="text-[11.5px] text-[#8a8a96] truncate">
            {activeTool === 'heal'
              ? 'Click or drag over blemishes to blend them away'
              : activeTool === 'clone'
                ? hasCloneSource
                  ? 'Source set · Drag to clone · Alt+Click to re-sample'
                  : 'Hold Alt + Click on photo to pick source'
                : 'Paint over areas to soften or sharpen locally'}
          </span>
        </>
      )}

      {activeTool === 'pen' && (
        <>
          <PhotoCheckbox checked={penFillEnabled} label="Fill" onChange={onTogglePenFill} />
          <PhotoScrubInput
            label="Stroke"
            value={penStrokeWidth}
            min={0}
            max={60}
            suffix="px"
            onChange={onChangePenStrokeWidth}
            inputWidthClass="w-[48px]"
          />
          {penPointCount === 0 ? (
            <span className="text-[11.5px] text-[#8a8a96]">
              Click for sharp corners · Click &amp; drag for curves · Click first dot to close
            </span>
          ) : (
            <div className="flex items-center gap-1.5 ml-auto shrink-0">
              <button
                type="button"
                onClick={onPenMakeSelection}
                disabled={penPointCount < 3}
                className="photo-pill-control h-[26px] px-2.5 text-[11.5px] text-[#e2e2ea] disabled:opacity-35 cursor-pointer"
              >
                To Selection
              </button>
              <button
                type="button"
                onClick={onPenMakeMask}
                disabled={penPointCount < 3}
                className="photo-pill-control h-[26px] px-2.5 text-[11.5px] text-[#e2e2ea] disabled:opacity-35 cursor-pointer"
              >
                To Mask
              </button>
              <button
                type="button"
                onClick={onPenClear}
                className="h-[26px] px-2 rounded-[6px] text-[11.5px] text-[#9898a4] hover:text-white hover:bg-[#35353b] cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={onPenCommitShape}
                disabled={penPointCount < 2}
                className="h-[26px] px-3 rounded-[7px] bg-[#624e94] hover:bg-[#705aa6] text-white text-[11.5px] font-medium disabled:opacity-35 cursor-pointer"
              >
                Finish Shape
              </button>
            </div>
          )}
        </>
      )}

      {activeTool === 'type' && (
        <>
          {textData ? (
            <>
              <PhotoDropdown
                value={textData.fontFamily}
                options={fonts.map((f) => ({ value: f.family, label: f.label }))}
                onChange={(fontFamily) => onUpdateTextStyle({ fontFamily }, true)}
                className="w-[164px]"
                menuWidthClass="w-[200px]"
              />
              <PhotoScrubInput
                label="Size"
                value={textData.fontSize}
                min={8}
                max={600}
                suffix="px"
                onChange={(fontSize) => onUpdateTextStyle({ fontSize })}
                onCommit={(fontSize) => onUpdateTextStyle({ fontSize }, true)}
                inputWidthClass="w-[58px]"
              />
              <div className="inline-flex items-center p-0.5 rounded-[7px] bg-[#1c1c1f]">
                {(
                  [
                    ['left', AlignLeft],
                    ['center', AlignCenter],
                    ['right', AlignRight],
                  ] as const
                ).map(([al, Icon]) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => onUpdateTextStyle({ align: al }, true)}
                    className={`w-[26px] h-[24px] rounded-[5px] inline-flex items-center justify-center cursor-pointer ${
                      textData.align === al ? 'bg-[#36363d] text-white' : 'text-[#9898a2] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
              <PhotoColorSwatch
                value={textData.color}
                onChange={(color, commit) => onUpdateTextStyle({ color }, commit)}
                title="Text Color"
                className="w-6 h-6 rounded-[5px]"
              />
            </>
          ) : (
            <span className="text-[12px] text-[#9898a2]">
              Click anywhere on canvas to place a Type Layer · Double-click text to edit
            </span>
          )}
        </>
      )}

      {activeTool === 'shape' && (
        <span className="text-[11.5px] text-[#8a8a96]">
          Drag on canvas to draw {activeShapeKind === 'rect' ? 'a rectangle' : activeShapeKind === 'ellipse' ? 'an ellipse' : activeShapeKind === 'polygon' ? 'a polygon' : 'a line'} · Hold Shift for 1:1
        </span>
      )}

      {activeTool === 'ai' && <PhotoAiOptionsBar {...aiBarProps} />}

      {activeTool === 'gradient' && (
        <>
          {gradData ? (
            <>
              <PhotoScrubInput
                label="Angle"
                value={gradData.angle}
                min={0}
                max={360}
                suffix="°"
                onChange={(angle) => onUpdateGradient({ angle })}
                onCommit={(angle) => onUpdateGradient({ angle }, true)}
                inputWidthClass="w-[54px]"
              />
              <button
                type="button"
                onClick={() => {
                  const swapped = [...gradData.stops].reverse().map((s) => ({ ...s, offset: 1 - s.offset }));
                  onUpdateGradient({ stops: swapped }, true);
                }}
                title="Reverse gradient stops"
                className="h-[26px] w-[26px] rounded-[6px] inline-flex items-center justify-center bg-[#323237] hover:bg-[#3c3c42] text-[#d2d2dc] cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <span className="text-[11.5px] text-[#8a8a96]">
              Drag across canvas to draw a {effectiveGradKind} gradient
            </span>
          )}
          <div className="flex items-center gap-1.5 pl-1 border-l border-white/[0.08]">
            {GRADIENT_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onAddPresetGradient(p.stops, p.angle)}
                title={`Apply ${p.label} gradient`}
                className="h-[22px] w-[30px] rounded-[5px] cursor-pointer hover:scale-105 transition-transform"
                style={{
                  background: `linear-gradient(${p.angle}deg, ${p.stops.map((s) => `${s.color} ${Math.round(s.offset * 100)}%`).join(', ')})`,
                }}
              />
            ))}
          </div>
        </>
      )}

      {activeTool === 'crop' && cropDraft && (
        <>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[12px] text-[#9898a2]">Ratio</span>
            <PhotoDropdown
              value={cropDraft.aspect}
              options={ASPECT_OPTIONS}
              onChange={(aspect) => onUpdateCropDraft({ aspect })}
              className="w-[108px]"
              menuWidthClass="w-[126px]"
            />
          </div>
          <PhotoScrubInput
            label="Straighten"
            value={cropDraft.straightenDeg}
            min={-45}
            max={45}
            step={0.5}
            decimals={1}
            suffix="°"
            onChange={(v) => onUpdateCropDraft({ straightenDeg: v })}
            inputWidthClass="w-[58px]"
          />
          <PhotoCheckbox checked={cropDraft.showThirds} label="Rule of Thirds" onChange={(showThirds) => onUpdateCropDraft({ showThirds })} />
          <div className="flex items-center gap-1.5 ml-auto shrink-0">
            <button type="button" onClick={onResetCrop} className="h-[28px] px-2.5 rounded-[6px] text-[12px] text-[#b0b0ba] hover:text-white hover:bg-[#35353b] cursor-pointer">
              Reset
            </button>
            <button type="button" onClick={onCancelCrop} className="photo-pill-control h-[28px] px-3 inline-flex items-center gap-1 text-[12px] text-[#e4e4ea] cursor-pointer">
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
            <button type="button" onClick={onApplyCrop} className="h-[28px] px-3.5 rounded-[7px] inline-flex items-center gap-1 text-[12px] font-medium bg-[#6e58a6] hover:bg-[#7d66b8] text-white cursor-pointer">
              <Check className="w-3.5 h-3.5" />
              <span>Apply</span>
            </button>
          </div>
        </>
      )}

      {activeTool === 'eyedropper' && (
        <div className="flex items-center gap-2.5 text-[12.5px]">
          <span className="w-4 h-4 rounded-[4px] ring-1 ring-white/25 shrink-0" style={{ backgroundColor: sampledHex || '#28282c' }} />
          <span className="photo-tabular text-[#f4f4f7] font-medium">{sampledHex ? sampledHex.toUpperCase() : 'Click canvas to sample'}</span>
          {sampledRgb && <span className="photo-tabular text-[#9898a2]">R {sampledRgb[0]} · G {sampledRgb[1]} · B {sampledRgb[2]}</span>}
        </div>
      )}

      {(activeTool === 'hand' || activeTool === 'zoom') && (
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={onFitView} className="photo-pill-control h-[28px] px-3 text-[12px] text-[#ececf0] cursor-pointer">
            Fit Screen
          </button>
          <button type="button" onClick={onZoom100} className="photo-pill-control h-[28px] px-3 text-[12px] text-[#ececf0] cursor-pointer">
            Actual Pixels (100%)
          </button>
          <PhotoCheckbox checked={showRulers} label="Show Rulers" onChange={onToggleRulers} className="ml-1" />
        </div>
      )}

      {activeTool !== 'ai' && aiBarProps.busyTask && (
        <div className="ml-auto inline-flex items-center gap-2 shrink-0 pl-3 border-l border-white/[0.08]">
          <div className="w-[88px] h-1.5 rounded-full bg-[#18181b] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#8f74c9] transition-[width] duration-150"
              style={{ width: `${Math.min(100, Math.max(4, aiBarProps.busyTask.percent))}%` }}
            />
          </div>
          <span className="text-[11px] text-[#dcdce6] photo-tabular">
            {Math.round(aiBarProps.busyTask.percent)}%
          </span>
          <button
            type="button"
            onClick={aiBarProps.onCancelJob}
            className="h-[25px] px-2.5 rounded-[6px] bg-[#35353d] hover:bg-[#42424c] text-[11.5px] text-[#e4e4ec] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};
