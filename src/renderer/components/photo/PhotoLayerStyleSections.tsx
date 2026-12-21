import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeftRight,
  ChevronDown,
  Italic,
} from 'lucide-react';
import {
  PhotoGradientData,
  PhotoLayer,
  PhotoShapeData,
  PhotoTextStyle,
} from '@shared/types/photo';
import { PhotoCheckbox, PhotoDropdown } from './PhotoControls';
import { PhotoDragValue } from './PhotoDragValue';
import { PhotoColorSwatch } from './PhotoColorSwatch';
import { PhotoFontOption } from './state/usePhotoFonts';

interface PhotoLayerStyleSectionsProps {
  layer: PhotoLayer;
  fonts: PhotoFontOption[];
  onUpdateText: (patch: Partial<PhotoTextStyle>, commit?: boolean) => void;
  onUpdateShape: (patch: Partial<PhotoShapeData>, commit?: boolean) => void;
  onUpdateGradient: (patch: Partial<PhotoGradientData>, commit?: boolean) => void;
  onStartEditText: () => void;
}

const WEIGHT_OPTIONS = [
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Medium' },
  { value: '600', label: 'Semi Bold' },
  { value: '700', label: 'Bold' },
];

const StyleSliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  decimals?: number;
  suffix?: string;
  defaultValue?: number;
  onChange: (v: number) => void;
  onCommit: () => void;
}> = ({ label, value, min, max, step = 1, decimals = 0, suffix = '', defaultValue, onChange, onCommit }) => (
  <PhotoDragValue
    label={label}
    value={value}
    min={min}
    max={max}
    step={step}
    decimals={decimals}
    suffix={suffix}
    defaultValue={defaultValue}
    onChange={onChange}
    onCommit={onCommit}
  />
);

/**
 * Character (Type), Vector Shape, and Gradient inspector sections with intuitive sliders.
 */
export const PhotoLayerStyleSections: React.FC<PhotoLayerStyleSectionsProps> = ({
  layer,
  fonts,
  onUpdateText,
  onUpdateShape,
  onUpdateGradient,
  onStartEditText,
}) => {
  return (
    <>
      {/* Character Section for Type Layers */}
      {layer.kind === 'text' && layer.textData && (
        <div className="px-3.5 py-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#a4a4ae]">
              <ChevronDown className="w-3.5 h-3.5 text-[#7f7f8a]" />
              <span>Character</span>
            </span>
            <button
              type="button"
              onClick={onStartEditText}
              className="text-[11px] text-[#baa4eb] hover:text-white cursor-pointer"
            >
              Edit on Canvas
            </button>
          </div>

          {/* Direct sidebar text editor so users can edit copy effortlessly anywhere */}
          <textarea
            rows={2}
            value={layer.textData.text}
            placeholder="Type your text..."
            onChange={(e) => onUpdateText({ text: e.target.value }, false)}
            onBlur={() => onUpdateText({}, true)}
            className="w-full rounded-[8px] bg-[#1c1c1f] px-2.5 py-1.5 text-[12px] text-[#f0f0f4] placeholder:text-[#666672] resize-none outline-none focus:ring-1 focus:ring-[#8f74c9]/70"
          />

          <PhotoDropdown
            value={layer.textData.fontFamily}
            options={fonts.map((f) => ({ value: f.family, label: f.label }))}
            onChange={(fontFamily) => onUpdateText({ fontFamily }, true)}
            className="w-full"
            menuWidthClass="w-[260px]"
          />

          <div className="flex items-center gap-2">
            <PhotoDropdown
              value={String(layer.textData.fontWeight)}
              options={WEIGHT_OPTIONS}
              onChange={(w) => onUpdateText({ fontWeight: Number(w) }, true)}
              className="flex-1"
              menuWidthClass="w-[150px]"
            />
            <button
              type="button"
              onClick={() => onUpdateText({ italic: !layer.textData!.italic }, true)}
              title="Italic"
              className={`h-[28px] w-[30px] rounded-[7px] inline-flex items-center justify-center cursor-pointer transition-colors ${
                layer.textData.italic
                  ? 'bg-[#8f74c9]/25 text-[#baa4eb]'
                  : 'photo-pill-control text-[#a4a4ae] hover:text-white'
              }`}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <PhotoColorSwatch
              value={layer.textData.color}
              onChange={(color, commit) => onUpdateText({ color }, commit)}
              title="Text Color"
              className="w-8 h-[28px]"
            />
          </div>

          <div className="space-y-1.5">
            <StyleSliderRow
              label="Font Size"
              value={layer.textData.fontSize}
              min={8}
              max={600}
              suffix=" px"
              defaultValue={96}
              onChange={(fontSize) => onUpdateText({ fontSize }, false)}
              onCommit={() => onUpdateText({}, true)}
            />

            <StyleSliderRow
              label="Line Height"
              value={layer.textData.lineHeight}
              min={0.8}
              max={3}
              step={0.05}
              decimals={2}
              suffix="×"
              defaultValue={1.2}
              onChange={(lineHeight) => onUpdateText({ lineHeight }, false)}
              onCommit={() => onUpdateText({}, true)}
            />

            <StyleSliderRow
              label="Letter Spacing"
              value={layer.textData.letterSpacing}
              min={-20}
              max={120}
              step={0.5}
              decimals={1}
              suffix=" px"
              defaultValue={0}
              onChange={(letterSpacing) => onUpdateText({ letterSpacing }, false)}
              onCommit={() => onUpdateText({}, true)}
            />
          </div>

          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[7px] bg-[#1c1c1f]">
            {(
              [
                ['left', AlignLeft, 'Left'],
                ['center', AlignCenter, 'Center'],
                ['right', AlignRight, 'Right'],
              ] as const
            ).map(([al, Icon, lbl]) => (
              <button
                key={al}
                type="button"
                onClick={() => onUpdateText({ align: al }, true)}
                className={`h-[24px] rounded-[5px] inline-flex items-center justify-center gap-1 text-[11px] cursor-pointer ${
                  layer.textData!.align === al
                    ? 'bg-[#36363d] text-white'
                    : 'text-[#9696a2] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{lbl}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Vector Shape Section */}
      {layer.kind === 'shape' && layer.shapeData && (
        <div className="px-3.5 py-3 space-y-2.5">
          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#a4a4ae]">
            <ChevronDown className="w-3.5 h-3.5 text-[#7f7f8a]" />
            <span>Vector Shape</span>
          </span>

          {layer.shapeData.shapeKind !== 'line' && (
            <div className="flex items-center justify-between">
              <PhotoCheckbox
                checked={layer.shapeData.fillEnabled}
                label="Fill"
                onChange={(fillEnabled) => onUpdateShape({ fillEnabled }, true)}
              />
              <PhotoColorSwatch
                value={layer.shapeData.fillColor}
                onChange={(fillColor, commit) => onUpdateShape({ fillColor }, commit)}
                title="Shape Fill Color"
              />
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-[11.5px] text-[#9696a2]">Stroke Color</span>
            <PhotoColorSwatch
              value={layer.shapeData.strokeColor}
              onChange={(strokeColor, commit) => onUpdateShape({ strokeColor }, commit)}
              title="Stroke Color"
            />
          </div>

          <StyleSliderRow
            label="Stroke Width"
            value={layer.shapeData.strokeWidth}
            min={0}
            max={100}
            suffix=" px"
            defaultValue={0}
            onChange={(strokeWidth) => onUpdateShape({ strokeWidth }, false)}
            onCommit={() => onUpdateShape({}, true)}
          />

          {layer.shapeData.shapeKind === 'rect' && (
            <StyleSliderRow
              label="Corner Radius"
              value={layer.shapeData.cornerRadius}
              min={0}
              max={400}
              suffix=" px"
              defaultValue={0}
              onChange={(cornerRadius) => onUpdateShape({ cornerRadius }, false)}
              onCommit={() => onUpdateShape({}, true)}
            />
          )}

          {layer.shapeData.shapeKind === 'polygon' && (
            <StyleSliderRow
              label="Sides"
              value={layer.shapeData.sides}
              min={3}
              max={12}
              defaultValue={6}
              onChange={(sides) => onUpdateShape({ sides: Math.round(sides) }, false)}
              onCommit={() => onUpdateShape({}, true)}
            />
          )}
        </div>
      )}

      {/* Gradient Section */}
      {layer.kind === 'gradient' && layer.gradientData && (
        <div className="px-3.5 py-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#a4a4ae]">
              <ChevronDown className="w-3.5 h-3.5 text-[#7f7f8a]" />
              <span>Gradient Fill</span>
            </span>
            <button
              type="button"
              onClick={() => {
                const swapped = [...layer.gradientData!.stops]
                  .reverse()
                  .map((s) => ({ ...s, offset: 1 - s.offset }));
                onUpdateGradient({ stops: swapped }, true);
              }}
              title="Reverse gradient"
              className="h-[22px] px-2 rounded-[5px] inline-flex items-center gap-1 text-[11px] text-[#b4b4c0] hover:text-white bg-[#323237] hover:bg-[#3c3c42] cursor-pointer"
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>Flip</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[7px] bg-[#1c1c1f]">
            {(['linear', 'radial'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => onUpdateGradient({ gradientKind: kind }, true)}
                className={`h-[24px] rounded-[5px] text-[11.5px] capitalize cursor-pointer ${
                  layer.gradientData!.gradientKind === kind
                    ? 'bg-[#36363d] text-white font-medium'
                    : 'text-[#9696a2] hover:text-white'
                }`}
              >
                {kind}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-[#9696a2]">Start</span>
              <PhotoColorSwatch
                value={layer.gradientData.stops[0]?.color || '#2b2349'}
                onChange={(color, commit) => {
                  const stops = [...layer.gradientData!.stops];
                  stops[0] = { ...stops[0], color };
                  onUpdateGradient({ stops }, commit);
                }}
                title="Gradient Start Color"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-[#9696a2]">End</span>
              <PhotoColorSwatch
                value={layer.gradientData.stops[layer.gradientData.stops.length - 1]?.color || '#f1b370'}
                onChange={(color, commit) => {
                  const stops = [...layer.gradientData!.stops];
                  const last = stops.length - 1;
                  stops[last] = { ...stops[last], color };
                  onUpdateGradient({ stops }, commit);
                }}
                title="Gradient End Color"
              />
            </div>
          </div>

          <StyleSliderRow
            label="Angle"
            value={layer.gradientData.angle}
            min={0}
            max={360}
            suffix="°"
            defaultValue={180}
            onChange={(angle) => onUpdateGradient({ angle }, false)}
            onCommit={() => onUpdateGradient({}, true)}
          />
        </div>
      )}
    </>
  );
};
