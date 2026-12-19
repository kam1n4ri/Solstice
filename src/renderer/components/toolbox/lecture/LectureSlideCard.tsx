import React from 'react';
import { ChevronLeft, ChevronRight, Loader2, SlidersHorizontal } from 'lucide-react';
import { DetectedLectureSlide } from '@shared/types/toolbox';
import { cn } from '@/lib/utils';

interface LectureSlideCardProps {
  slide: DetectedLectureSlide;
  pdfPageNumber: number | null;
  isNudging?: boolean;
  onToggleSelected: () => void;
  onNudge: (deltaSec: number) => void;
  onOpenScrubber: () => void;
}

export const LectureSlideCard: React.FC<LectureSlideCardProps> = ({
  slide,
  pdfPageNumber,
  isNudging = false,
  onToggleSelected,
  onNudge,
  onOpenScrubber,
}) => {
  const selected = pdfPageNumber !== null;

  return (
    <div
      className={cn(
        'group rounded-2xl bg-white border transition-all overflow-hidden flex flex-col',
        selected
          ? 'border-[#141416]/35 shadow-[0_6px_22px_-10px_rgba(15,23,42,0.18)]'
          : 'border-slate-900/[0.06] shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-slate-900/[0.14]'
      )}
    >
      {/* Clicking the image toggles whether this real frame is included in the PDF */}
      <div
        onClick={onToggleSelected}
        className="relative aspect-video bg-[#f2faf6] overflow-hidden cursor-pointer select-none"
      >
        <img
          src={slide.previewDataUrl}
          alt={`Board moment at ${slide.timestampLabel}`}
          className={cn(
            'h-full w-full object-cover transition-transform duration-200',
            selected ? 'scale-[1.0]' : 'group-hover:scale-[1.015]'
          )}
        />

        {/* Top-left PDF page badge (empty subtle circle when unselected, crisp page number when picked) */}
        <div
          className={cn(
            'absolute top-2.5 left-2.5 h-6 min-w-6 px-1.5 rounded-lg flex items-center justify-center text-[11px] font-semibold transition-all shadow-sm',
            selected
              ? 'bg-[#141416] text-white'
              : 'bg-white/85 text-slate-400 group-hover:bg-white group-hover:text-[#141416]'
          )}
        >
          {selected ? pdfPageNumber : '+'}
        </div>

        {/* Top-right Scrub / Inspect button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenScrubber();
          }}
          title="Inspect full size or scrub video around this moment"
          className="absolute top-2.5 right-2.5 h-6 px-2 rounded-lg bg-white/90 hover:bg-white text-[#141416] text-[10.5px] font-medium inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm cursor-pointer"
        >
          <SlidersHorizontal className="h-3 w-3" />
          <span>Adjust</span>
        </button>
      </div>

      {/* Bottom bar: quick ±3s nudger + Adjust / Scrub trigger */}
      <div className="px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-0.5 bg-[#f6f8fb] rounded-lg px-0.5 py-0.5">
          <button
            type="button"
            disabled={isNudging}
            title="Step 3 seconds earlier"
            onClick={() => onNudge(-3)}
            className="h-5 w-5 rounded-md text-slate-500 hover:text-[#141416] hover:bg-white inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-3 w-3" />
          </button>
          <span className="px-1 text-[11px] font-medium text-slate-600 tabular-nums min-w-[42px] text-center">
            {isNudging ? <Loader2 className="h-3 w-3 animate-spin mx-auto" /> : slide.timestampLabel}
          </span>
          <button
            type="button"
            disabled={isNudging}
            title="Step 3 seconds later"
            onClick={() => onNudge(3)}
            className="h-5 w-5 rounded-md text-slate-500 hover:text-[#141416] hover:bg-white inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenScrubber}
          className="h-6 px-2 rounded-lg bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-[11px] font-medium text-slate-600 hover:text-[#141416] transition-colors cursor-pointer"
        >
          Scrub
        </button>
      </div>
    </div>
  );
};
