import React from 'react';
import { Check } from 'lucide-react';
import { PdfFormFieldInfo } from '@shared/types';
import { rectBaseToViewport } from '../annotations/pdfRotationGeometry';
import { cn } from '@/lib/utils';

interface PdfFormOverlayProps {
  fields: PdfFormFieldInfo[];
  pageWidth: number;
  pageHeight: number;
  totalRotation: number;
  interactive: boolean;
  onUpdateField: (id: string, patch: { value?: string; checked?: boolean }) => void;
}

/** Interactive monochrome form controls positioned over native PDF AcroForm fields. */
export const PdfFormOverlay: React.FC<PdfFormOverlayProps> = ({
  fields,
  pageWidth,
  pageHeight,
  totalRotation,
  interactive,
  onUpdateField,
}) => {
  if (!fields.length || pageWidth <= 0 || pageHeight <= 0) return null;

  const controlPointer = interactive ? 'pointer-events-auto' : 'pointer-events-none';

  return (
    <div className="absolute inset-0 z-[12] no-print pointer-events-none">
      {fields.map((field) => {
        const rect = rectBaseToViewport(
          {
            xRatio: field.xRatio,
            yRatio: field.yRatio,
            widthRatio: field.widthRatio,
            heightRatio: field.heightRatio,
          },
          totalRotation
        );

        const left = rect.xRatio * pageWidth;
        const top = rect.yRatio * pageHeight;
        const width = Math.max(14, rect.widthRatio * pageWidth);
        const height = Math.max(14, rect.heightRatio * pageHeight);

        const baseStyle: React.CSSProperties = {
          position: 'absolute',
          left,
          top,
          width,
          height,
        };

        if (field.fieldType === 'checkbox') {
          return (
            <button
              key={field.id}
              type="button"
              disabled={field.readOnly}
              style={baseStyle}
              onClick={() => onUpdateField(field.id, { checked: !field.checked })}
              title={field.name}
              className={cn(
                'flex items-center justify-center rounded-[3px] border transition-colors cursor-pointer',
                controlPointer,
                field.checked
                  ? 'bg-[#141416]/90 border-[#141416] text-white'
                  : 'bg-sky-50/60 border-slate-400/70 hover:bg-sky-100/80'
              )}
            >
              {field.checked && <Check className="w-3/4 h-3/4 stroke-[3]" />}
            </button>
          );
        }

        if (field.fieldType === 'radio') {
          return (
            <button
              key={field.id}
              type="button"
              disabled={field.readOnly}
              style={baseStyle}
              onClick={() => onUpdateField(field.id, { checked: true })}
              title={field.name}
              className={cn(
                'flex items-center justify-center rounded-full border transition-colors cursor-pointer',
                controlPointer,
                field.checked
                  ? 'bg-[#141416]/90 border-[#141416]'
                  : 'bg-sky-50/60 border-slate-400/70 hover:bg-sky-100/80'
              )}
            >
              {field.checked && <span className="w-1/2 h-1/2 rounded-full bg-white" />}
            </button>
          );
        }

        if ((field.fieldType === 'combo' || field.fieldType === 'list') && field.options.length > 0) {
          return (
            <select
              key={field.id}
              value={field.value}
              disabled={field.readOnly}
              style={baseStyle}
              onChange={(e) => onUpdateField(field.id, { value: e.target.value })}
              title={field.name}
              className={cn(
                'px-1 rounded-[3px] bg-sky-50/75 hover:bg-sky-50/95 focus:bg-white border border-slate-400/60 focus:border-[#141416] text-[11px] text-[#141416] outline-none',
                controlPointer
              )}
            >
              {!field.options.includes(field.value) && (
                <option value={field.value}>{field.value || 'Select...'}</option>
              )}
              {field.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          );
        }

        if (field.multiline) {
          return (
            <textarea
              key={field.id}
              value={field.value}
              readOnly={field.readOnly}
              style={{ ...baseStyle, fontSize: Math.max(10, Math.min(14, height * 0.22)) }}
              onChange={(e) => onUpdateField(field.id, { value: e.target.value })}
              title={field.name}
              className={cn(
                'px-1.5 py-0.5 rounded-[3px] bg-sky-50/65 hover:bg-sky-50/90 focus:bg-white border border-slate-400/50 focus:border-[#141416] text-[#141416] resize-none outline-none leading-snug',
                controlPointer
              )}
            />
          );
        }

        return (
          <input
            key={field.id}
            type="text"
            value={field.value}
            readOnly={field.readOnly}
            style={{ ...baseStyle, fontSize: Math.max(10, Math.min(14, height * 0.62)) }}
            onChange={(e) => onUpdateField(field.id, { value: e.target.value })}
            title={field.name}
            className={cn(
              'px-1.5 rounded-[3px] bg-sky-50/65 hover:bg-sky-50/90 focus:bg-white border border-slate-400/50 focus:border-[#141416] text-[#141416] outline-none',
              controlPointer
            )}
          />
        );
      })}
    </div>
  );
};
