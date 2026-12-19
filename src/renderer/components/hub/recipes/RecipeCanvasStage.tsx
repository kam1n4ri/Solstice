import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Plus, X } from 'lucide-react';
import { RecipeEdge, RecipeNode } from '@shared/types/recipes';
import { canConnectNodeKinds } from './recipeNodeCatalog';
import { NODE_H, NODE_W, NodeLiveState, RecipeNodeCard } from './RecipeNodeCard';

interface RecipeCanvasStageProps {
  nodes: RecipeNode[];
  edges: RecipeEdge[];
  selectedNodeId: string | null;
  nextCounter: number;
  liveStates: Record<string, NodeLiveState>;
  onSelectNode: (id: string | null) => void;
  onMoveNode: (id: string, x: number, y: number) => void;
  onConnectNodes: (fromId: string, toId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(56, Math.abs(x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export const RecipeCanvasStage: React.FC<RecipeCanvasStageProps> = ({
  nodes,
  edges,
  selectedNodeId,
  nextCounter,
  liveStates,
  onSelectNode,
  onMoveNode,
  onConnectNodes,
  onDeleteEdge,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [zoom, setZoom] = useState(1);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);

  const [draggingNode, setDraggingNode] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [panning, setPanning] = useState<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const [draftWire, setDraftWire] = useState<{
    fromNodeId: string;
    x2: number;
    y2: number;
  } | null>(null);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  useEffect(() => {
    if (!draggingNode && !panning && !draftWire) return;

    const onMove = (e: PointerEvent) => {
      if (draggingNode) {
        const dx = (e.clientX - draggingNode.startClientX) / zoom;
        const dy = (e.clientY - draggingNode.startClientY) / zoom;
        onMoveNode(
          draggingNode.id,
          Math.round(draggingNode.origX + dx),
          Math.round(draggingNode.origY + dy)
        );
      } else if (panning) {
        setPan({
          x: panning.origPanX + (e.clientX - panning.startClientX),
          y: panning.origPanY + (e.clientY - panning.startClientY),
        });
      } else if (draftWire) {
        const pt = toCanvasCoords(e.clientX, e.clientY);
        setDraftWire((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
      }
    };

    const onUp = () => {
      setDraggingNode(null);
      setPanning(null);
      setDraftWire(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingNode, panning, draftWire, zoom, pan.x, pan.y, onMoveNode]);

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    onSelectNode(null);
    setPanning({
      startClientX: e.clientX,
      startClientY: e.clientY,
      origPanX: pan.x,
      origPanY: pan.y,
    });
  };

  const handleNodePointerDown = (e: React.PointerEvent, nodeId: string) => {
    e.stopPropagation();
    const target = nodes.find((n) => n.id === nodeId);
    if (!target) return;
    onSelectNode(nodeId);
    setDraggingNode({
      id: nodeId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: target.x,
      origY: target.y,
    });
  };

  const handleStartWire = (e: React.PointerEvent, fromNodeId: string) => {
    const pt = toCanvasCoords(e.clientX, e.clientY);
    setDraftWire({ fromNodeId, x2: pt.x, y2: pt.y });
  };

  const handleCompleteWire = (e: React.PointerEvent, toNodeId: string) => {
    e.stopPropagation();
    if (draftWire && draftWire.fromNodeId !== toNodeId) {
      onConnectNodes(draftWire.fromNodeId, toNodeId);
    }
    setDraftWire(null);
  };

  const handleFitView = () => {
    if (nodes.length === 0 || !stageRef.current) {
      setPan({ x: 24, y: 24 });
      setZoom(1);
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxX = Math.max(...nodes.map((n) => n.x + NODE_W));
    const maxY = Math.max(...nodes.map((n) => n.y + NODE_H));
    const pad = 64;
    const scaleX = (rect.width - pad * 2) / Math.max(1, maxX - minX);
    const scaleY = (rect.height - pad * 2) / Math.max(1, maxY - minY);
    const nextZoom = Math.max(0.55, Math.min(1.05, Math.min(scaleX, scaleY)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setZoom(nextZoom);
    setPan({
      x: Math.round(rect.width / 2 - cx * nextZoom),
      y: Math.round(rect.height / 2 - cy * nextZoom),
    });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      setZoom((z) => Math.max(0.5, Math.min(1.5, Number((z * factor).toFixed(2)))));
    }
  };

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const draftFromNode = draftWire ? nodeMap.get(draftWire.fromNodeId) : null;

  return (
    <div
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      onWheel={handleWheel}
      className="relative flex-1 min-h-0 overflow-hidden bg-[#f6f8fb] cursor-grab active:cursor-grabbing"
      style={{
        backgroundImage: 'radial-gradient(rgba(15, 23, 42, 0.12) 1px, transparent 1px)',
        backgroundSize: `${22 * zoom}px ${22 * zoom}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      {/* Transformed world layer */}
      <div
        className="absolute inset-0 origin-top-left"
        style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }}
      >
        {/* Smooth Bezier Connections */}
        <svg className="overflow-visible absolute inset-0 pointer-events-none" width="1" height="1">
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
            const isActiveFlow =
              liveStates[from.id]?.status === 'done' ||
              liveStates[to.id]?.status === 'running';

            return (
              <g key={edge.id} className="pointer-events-auto">
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={18}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredEdgeId(edge.id)}
                  onMouseLeave={() => setHoveredEdgeId(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteEdge(edge.id);
                  }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={isHovered ? '#e11d48' : isActiveFlow ? '#141416' : '#94a3b8'}
                  strokeWidth={isHovered || isActiveFlow ? 2.4 : 2}
                  strokeLinecap="round"
                  className="pointer-events-none transition-colors"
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
              stroke="#141416"
              strokeWidth={2}
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
          )}
        </svg>

        {/* Midpoint disconnect pills on hover */}
        {edges.map((edge) => {
          if (hoveredEdgeId !== edge.id) return null;
          const from = nodeMap.get(edge.fromNode);
          const to = nodeMap.get(edge.toNode);
          if (!from || !to) return null;
          const mx = (from.x + NODE_W + to.x) / 2;
          const my = (from.y + NODE_H / 2 + to.y + NODE_H / 2) / 2;
          return (
            <button
              key={`del-${edge.id}`}
              type="button"
              style={{ transform: `translate3d(${mx - 10}px, ${my - 10}px, 0)` }}
              onMouseEnter={() => setHoveredEdgeId(edge.id)}
              onMouseLeave={() => setHoveredEdgeId(null)}
              onClick={(e) => {
                e.stopPropagation();
                onDeleteEdge(edge.id);
              }}
              title="Disconnect"
              className="absolute left-0 top-0 z-30 h-5 w-5 rounded-full bg-white text-rose-600 shadow border border-slate-900/10 flex items-center justify-center cursor-pointer"
            >
              <X className="h-3 w-3" />
            </button>
          );
        })}

        {/* Draggable Node Cards */}
        {nodes.map((node) => {
          const canAccept = Boolean(
            draftFromNode &&
              draftFromNode.id !== node.id &&
              canConnectNodeKinds(draftFromNode.kind, node.kind)
          );
          return (
            <RecipeNodeCard
              key={node.id}
              node={node}
              selected={selectedNodeId === node.id}
              nextCounter={nextCounter}
              liveState={liveStates[node.id]}
              canAcceptDropWire={canAccept}
              onPointerDownNode={handleNodePointerDown}
              onStartWire={handleStartWire}
              onCompleteWire={handleCompleteWire}
            />
          );
        })}
      </div>

      {/* Quiet bottom-left zoom controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-4 left-4 z-30 flex items-center gap-0.5 rounded-xl bg-white/95 backdrop-blur-md border border-slate-900/[0.08] shadow-[0_6px_20px_-6px_rgba(15,23,42,0.12)] p-1"
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
          aria-label="Zoom out"
          className="h-7 w-7 rounded-lg text-slate-600 hover:text-[#141416] hover:bg-slate-900/[0.05] inline-flex items-center justify-center cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="px-2 text-[11px] font-medium text-slate-600 min-w-[44px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
          aria-label="Zoom in"
          className="h-7 w-7 rounded-lg text-slate-600 hover:text-[#141416] hover:bg-slate-900/[0.05] inline-flex items-center justify-center cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleFitView}
          title="Fit nodes to screen"
          className="h-7 w-7 rounded-lg text-slate-600 hover:text-[#141416] hover:bg-slate-900/[0.05] inline-flex items-center justify-center cursor-pointer"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Subtle hint at bottom-center */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 hidden sm:block">
        <span className="text-[11px] text-slate-400 bg-white/80 backdrop-blur-sm px-3 py-1 rounded-xl border border-slate-900/[0.05]">
          Drag from a node&apos;s right dot to connect · Click a line to disconnect
        </span>
      </div>
    </div>
  );
};
