import React from 'react';
import {
  AlertCircle,
  Check,
  FileImage,
  FileText,
  FileUp,
  Images,
  Loader2,
  Lock,
  Merge,
  Minimize2,
  Save,
  ScanText,
  Scissors,
  Unlock,
} from 'lucide-react';
import { RecipeNode, RecipeNodeKind } from '@shared/types/recipes';
import { getNodeSpec, summarizeNodeConfig } from './recipeNodeCatalog';
import { cn } from '@/lib/utils';

export const NODE_W = 228;
export const NODE_H = 92;

const NODE_ICONS: Record<RecipeNodeKind, React.ComponentType<{ className?: string }>> = {
  input_files: FileUp,
  pdf_to_images: Images,
  images_to_pdf: FileImage,
  pdf_merge: Merge,
  pdf_extract_pages: Scissors,
  pdf_compress: Minimize2,
  pdf_ocr: ScanText,
  pdf_protect: Lock,
  pdf_unlock: Unlock,
  pdf_to_docs: FileText,
  output_save: Save,
};

export interface NodeLiveState {
  status: 'running' | 'done' | 'error' | string;
  detail?: string;
}

interface RecipeNodeCardProps {
  node: RecipeNode;
  selected: boolean;
  nextCounter: number;
  liveState?: NodeLiveState;
  canAcceptDropWire: boolean;
  onPointerDownNode: (e: React.PointerEvent, nodeId: string) => void;
  onStartWire: (e: React.PointerEvent, fromNodeId: string) => void;
  onCompleteWire: (e: React.PointerEvent, toNodeId: string) => void;
}

export const RecipeNodeCard: React.FC<RecipeNodeCardProps> = ({
  node,
  selected,
  nextCounter,
  liveState,
  canAcceptDropWire,
  onPointerDownNode,
  onStartWire,
  onCompleteWire,
}) => {
  const spec = getNodeSpec(node.kind);
  const Icon = NODE_ICONS[node.kind] || FileText;
  const subtitle = liveState?.detail || summarizeNodeConfig(node, nextCounter);
  const isRunning = liveState?.status === 'running';
  const isDone = liveState?.status === 'done';
  const isError = liveState?.status === 'error';

  return (
    <div
      style={{
        transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
        width: NODE_W,
        height: NODE_H,
      }}
      onPointerDown={(e) => onPointerDownNode(e, node.id)}
      onPointerUp={(e) => {
        if (canAcceptDropWire) onCompleteWire(e, node.id);
      }}
      className={cn(
        'absolute left-0 top-0 rounded-2xl bg-white select-none transition-shadow cursor-grab active:cursor-grabbing flex flex-col justify-between p-3.5',
        selected
          ? 'ring-2 ring-[#141416] shadow-[0_14px_34px_-10px_rgba(15,23,42,0.18)] z-20'
          : canAcceptDropWire
            ? 'ring-2 ring-slate-400/70 shadow-[0_12px_28px_-10px_rgba(15,23,42,0.14)] z-10'
            : 'border border-slate-900/[0.08] shadow-[0_3px_12px_-4px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_24px_-8px_rgba(15,23,42,0.13)] z-10'
      )}
    >
      {/* Input port (left center) */}
      {spec.inputPort && (
        <button
          type="button"
          title={`Input (${spec.inputPort})`}
          aria-label={`Connect to ${spec.label}`}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => onCompleteWire(e, node.id)}
          className={cn(
            'absolute -left-2.5 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full flex items-center justify-center transition-transform cursor-crosshair',
            canAcceptDropWire ? 'scale-125' : 'hover:scale-115'
          )}
        >
          <span
            className={cn(
              'h-3 w-3 rounded-full border-2 border-white shadow-[0_1px_3px_rgba(15,23,42,0.22)] transition-colors',
              canAcceptDropWire ? 'bg-[#141416]' : 'bg-slate-400'
            )}
          />
        </button>
      )}

      {/* Output port (right center) */}
      {spec.outputPort && (
        <button
          type="button"
          title={`Drag to connect (${spec.outputPort})`}
          aria-label={`Connect from ${spec.label}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            onStartWire(e, node.id);
          }}
          className="absolute -right-2.5 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full flex items-center justify-center hover:scale-120 transition-transform cursor-crosshair"
        >
          <span className="h-3 w-3 rounded-full bg-[#141416] border-2 border-white shadow-[0_1px_3px_rgba(15,23,42,0.28)]" />
        </button>
      )}

      {/* Card Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-7 w-7 rounded-xl bg-[#f6f8fb] text-[#141416] flex items-center justify-center shrink-0">
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="text-[12.5px] font-semibold text-[#141416] truncate">
            {spec.label}
          </span>
        </div>

        {isRunning && <Loader2 className="h-3.5 w-3.5 text-[#141416] animate-spin shrink-0" />}
        {isDone && (
          <span className="h-4.5 w-4.5 rounded-full bg-[#141416] text-white flex items-center justify-center shrink-0">
            <Check className="h-2.5 w-2.5" strokeWidth={2.8} />
          </span>
        )}
        {isError && <AlertCircle className="h-3.5 w-3.5 text-rose-500 shrink-0" />}
      </div>

      {/* Card Footer Config Summary */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <p
          className={cn(
            'text-[11px] truncate',
            isError ? 'text-rose-600' : isRunning ? 'text-[#141416] font-medium' : 'text-slate-500'
          )}
        >
          {subtitle}
        </p>
        <span className="text-[10px] text-slate-400 uppercase tracking-wide shrink-0">
          {spec.outputPort ?? 'out'}
        </span>
      </div>
    </div>
  );
};
