import React from 'react';
import { AlertCircle, Check, Loader2, Plus } from 'lucide-react';
import { RecipeNode } from '@shared/types/recipes';
import {
  getGroupIconWellClass,
  getNodeSpec,
  summarizeNodeConfig,
} from './recipeNodeCatalog';
import { RECIPE_NODE_ICONS } from './recipeNodeIcons';
import { NODE_H, NODE_W } from './recipeGraphUtils';
import { cn } from '@/lib/utils';

export { NODE_H, NODE_W };

export interface NodeLiveState {
  status: 'running' | 'done' | 'error' | 'canceled' | string;
  detail?: string;
  percent?: number;
}

interface RecipeNodeCardProps {
  node: RecipeNode;
  stepIndex: number | null;
  selected: boolean;
  nextCounter: number;
  hasOutgoingEdge: boolean;
  liveState?: NodeLiveState;
  canAcceptDropWire: boolean;
  onPointerDownNode: (e: React.PointerEvent, nodeId: string) => void;
  onStartWire: (e: React.PointerEvent, fromNodeId: string) => void;
  onCompleteWire: (e: React.PointerEvent, toNodeId: string) => void;
  onOpenQuickAddAfter: (nodeId: string, clientX: number, clientY: number) => void;
}

export const RecipeNodeCard: React.FC<RecipeNodeCardProps> = ({
  node,
  stepIndex,
  selected,
  nextCounter,
  hasOutgoingEdge,
  liveState,
  canAcceptDropWire,
  onPointerDownNode,
  onStartWire,
  onCompleteWire,
  onOpenQuickAddAfter,
}) => {
  const spec = getNodeSpec(node.kind);
  const Icon = RECIPE_NODE_ICONS[node.kind];
  const subtitle = liveState?.detail || summarizeNodeConfig(node, nextCounter);
  const isRunning = liveState?.status === 'running';
  const isDone = liveState?.status === 'done';
  const isError = liveState?.status === 'error';
  const progressPct =
    isRunning && typeof liveState?.percent === 'number'
      ? Math.max(4, Math.min(100, liveState.percent))
      : null;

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
        'group/card absolute left-0 top-0 rounded-2xl bg-white dark:bg-[#252529] select-none transition-shadow cursor-grab active:cursor-grabbing flex flex-col justify-between p-3.5',
        selected
          ? 'ring-2 ring-[#141416] dark:ring-white/80 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.18)] dark:shadow-[0_16px_38px_rgba(0,0,0,0.6)] z-20'
          : canAcceptDropWire
            ? 'ring-2 ring-slate-400/80 dark:ring-[#baa4eb] shadow-[0_12px_28px_-10px_rgba(15,23,42,0.15)] z-10'
            : isRunning
              ? 'ring-1 ring-[#141416]/30 dark:ring-white/30 shadow-[0_12px_30px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)] z-15'
              : 'border border-slate-900/[0.075] dark:border-transparent shadow-[0_3px_12px_-4px_rgba(15,23,42,0.08)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.42)] hover:shadow-[0_10px_24px_-8px_rgba(15,23,42,0.14)] dark:hover:bg-[#2b2b31] z-10'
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
              'h-3 w-3 rounded-full border-2 border-white dark:border-[#252529] shadow-[0_1px_3px_rgba(15,23,42,0.22)] transition-colors',
              canAcceptDropWire
                ? 'bg-[#141416] dark:bg-[#baa4eb]'
                : 'bg-slate-400 dark:bg-[#767684]'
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
          <span className="h-3 w-3 rounded-full bg-[#141416] dark:bg-[#e4e4ec] border-2 border-white dark:border-[#252529] shadow-[0_1px_3px_rgba(15,23,42,0.28)]" />
        </button>
      )}

      {/* Trailing quick-add `+` button when output port is open */}
      {spec.outputPort && !hasOutgoingEdge && (
        <button
          type="button"
          title="Add next step"
          aria-label={`Add step after ${spec.label}`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onOpenQuickAddAfter(node.id, e.clientX, e.clientY);
          }}
          className="absolute -right-9 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-white dark:bg-[#2e2e36] text-slate-500 dark:text-[#b4b4c2] hover:text-[#141416] dark:hover:text-[#f2f2f6] hover:scale-110 border border-slate-900/[0.08] dark:border-transparent shadow-[0_3px_10px_rgba(15,23,42,0.1)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.45)] flex items-center justify-center transition-all cursor-pointer opacity-75 group-hover/card:opacity-100"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Card Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={cn(
              'h-7.5 w-7.5 rounded-xl flex items-center justify-center shrink-0',
              getGroupIconWellClass(spec.group)
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="text-[12.5px] font-semibold text-[#141416] dark:text-[#f2f2f6] truncate">
            {spec.label}
          </span>
        </div>

        <div className="shrink-0 flex items-center">
          {isRunning ? (
            <Loader2 className="h-3.5 w-3.5 text-[#141416] dark:text-[#f2f2f6] animate-spin" />
          ) : isDone ? (
            <span className="h-4.5 w-4.5 rounded-full bg-[#141416] dark:bg-[#f2f2f6] text-white dark:text-[#141416] flex items-center justify-center">
              <Check className="h-2.5 w-2.5" strokeWidth={2.8} />
            </span>
          ) : isError ? (
            <AlertCircle className="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
          ) : stepIndex !== null ? (
            <span className="text-[10.5px] font-medium tabular-nums text-slate-300 dark:text-[#5d5d6a]">
              {String(stepIndex).padStart(2, '0')}
            </span>
          ) : null}
        </div>
      </div>

      {/* Card Footer Config Summary */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <p
          className={cn(
            'text-[11px] truncate',
            isError
              ? 'text-rose-600 dark:text-rose-400'
              : isRunning
                ? 'text-[#141416] dark:text-[#f2f2f6] font-medium'
                : 'text-slate-500 dark:text-[#9696a2]'
          )}
        >
          {subtitle}
        </p>
        <span className="text-[9.5px] font-medium text-slate-400 dark:text-[#6f6f7c] uppercase tracking-wider shrink-0">
          {spec.outputPort ?? 'save'}
        </span>
      </div>

      {/* Integrated bottom progress bar when actively running */}
      {progressPct !== null && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] rounded-b-2xl overflow-hidden bg-slate-900/[0.06] dark:bg-white/[0.08]">
          <div
            className="h-full bg-[#141416] dark:bg-[#baa4eb] transition-[width] duration-200 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}
    </div>
  );
};
