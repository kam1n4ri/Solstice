import React from 'react';
import { Plus, X } from 'lucide-react';
import { RecipeEdge, RecipeNode } from '@shared/types/recipes';
import { bezierPath, NODE_H, NODE_W } from './recipeGraphUtils';
import { NodeLiveState } from './RecipeNodeCard';

interface RecipeCanvasEdgesProps {
  edges: RecipeEdge[];
  nodeMap: Map<string, RecipeNode>;
  isDark: boolean;
  hoveredEdgeId: string | null;
  dragSpliceEdgeId: string | null;
  isDraggingLibraryStep: boolean;
  liveStates: Record<string, NodeLiveState>;
  draftFromNode: RecipeNode | null;
  draftWire: { x2: number; y2: number } | null;
  onHoverEdge: (edgeId: string | null) => void;
  onInsertOnEdge: (edge: RecipeEdge, clientX: number, clientY: number) => void;
  onDeleteEdge: (edgeId: string) => void;
}

export const RecipeCanvasEdges: React.FC<RecipeCanvasEdgesProps> = ({
  edges,
  nodeMap,
  isDark,
  hoveredEdgeId,
  dragSpliceEdgeId,
  isDraggingLibraryStep,
  liveStates,
  draftFromNode,
  draftWire,
  onHoverEdge,
  onInsertOnEdge,
  onDeleteEdge,
}) => {
  return (
    <>
      <svg
        className="overflow-visible absolute inset-0 pointer-events-none"
        width="1"
        height="1"
      >
        {edges.map((edge) => {
          const from = nodeMap.get(edge.fromNode);
          const to = nodeMap.get(edge.toNode);
          if (!from || !to) return null;
          const x1 = from.x + NODE_W;
          const y1 = from.y + NODE_H / 2;
          const x2 = to.x;
          const y2 = to.y + NODE_H / 2;
          const d = bezierPath(x1, y1, x2, y2);
          const isHovered = hoveredEdgeId === edge.id;
          const isSpliceTarget = dragSpliceEdgeId === edge.id;
          const isActiveFlow =
            liveStates[from.id]?.status === 'done' ||
            liveStates[to.id]?.status === 'running';

          return (
            <g key={edge.id} className="pointer-events-auto">
              <path
                d={d}
                fill="none"
                stroke="transparent"
                strokeWidth={22}
                className="cursor-pointer"
                onMouseEnter={() => onHoverEdge(edge.id)}
                onMouseLeave={() => onHoverEdge(null)}
              />
              <path
                d={d}
                fill="none"
                stroke={
                  isSpliceTarget
                    ? isDark
                      ? '#baa4eb'
                      : '#141416'
                    : isHovered
                      ? isDark
                        ? '#d4d4e0'
                        : '#141416'
                      : isActiveFlow
                        ? isDark
                          ? '#baa4eb'
                          : '#141416'
                        : isDark
                          ? '#595966'
                          : '#94a3b8'
                }
                strokeWidth={isSpliceTarget ? 3 : isHovered || isActiveFlow ? 2.4 : 2}
                strokeDasharray={isSpliceTarget ? '6 4' : undefined}
                strokeLinecap="round"
                className="pointer-events-none transition-all"
              />
            </g>
          );
        })}

        {draftFromNode && draftWire && (
          <path
            d={bezierPath(
              draftFromNode.x + NODE_W,
              draftFromNode.y + NODE_H / 2,
              draftWire.x2,
              draftWire.y2
            )}
            fill="none"
            stroke={isDark ? '#baa4eb' : '#141416'}
            strokeWidth={2}
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
        )}
      </svg>

      {edges.map((edge) => {
        const isSpliceTarget = dragSpliceEdgeId === edge.id;
        const isHovered = hoveredEdgeId === edge.id && !isDraggingLibraryStep;
        if (!isSpliceTarget && !isHovered) return null;
        const from = nodeMap.get(edge.fromNode);
        const to = nodeMap.get(edge.toNode);
        if (!from || !to) return null;
        const mx = (from.x + NODE_W + to.x) / 2;
        const my = (from.y + NODE_H / 2 + to.y + NODE_H / 2) / 2;

        if (isSpliceTarget) {
          return (
            <div
              key={`splice-${edge.id}`}
              style={{ transform: `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)` }}
              className="pointer-events-none absolute left-0 top-0 z-30 px-2.5 py-1 rounded-xl bg-[#141416] dark:bg-[#baa4eb] text-white dark:text-[#141416] text-[10.5px] font-semibold shadow-lg whitespace-nowrap"
            >
              Drop to insert
            </div>
          );
        }

        return (
          <div
            key={`mid-${edge.id}`}
            style={{ transform: `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)` }}
            onMouseEnter={() => onHoverEdge(edge.id)}
            onMouseLeave={() => onHoverEdge(null)}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute left-0 top-0 z-30 flex items-center gap-0.5 rounded-full bg-white dark:bg-[#2c2c34] border border-slate-900/[0.09] dark:border-transparent shadow-[0_6px_18px_rgba(15,23,42,0.14)] dark:shadow-[0_8px_22px_rgba(0,0,0,0.55)] p-0.5"
          >
            <button
              type="button"
              title="Insert step here"
              onClick={(e) => {
                e.stopPropagation();
                onInsertOnEdge(edge, e.clientX, e.clientY);
              }}
              className="h-5.5 w-5.5 rounded-full text-[#141416] dark:text-[#f2f2f6] hover:bg-[#f3f5f8] dark:hover:bg-[#3a3a44] flex items-center justify-center cursor-pointer"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Disconnect"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteEdge(edge.id);
              }}
              className="h-5.5 w-5.5 rounded-full text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        );
      })}
    </>
  );
};
