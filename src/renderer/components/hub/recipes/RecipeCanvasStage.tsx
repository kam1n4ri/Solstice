import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, Maximize2, Minus, Plus } from 'lucide-react';
import { RecipeEdge, RecipeNode, RecipeNodeKind } from '@shared/types/recipes';
import { useIsDarkMode } from '@/lib/themeService';
import {
  canConnectNodeKinds,
  getCompatibleNextSpecs,
  getCompatibleSpliceSpecs,
  getNodeSpec,
} from './recipeNodeCatalog';
import { findClosestEdgeToPoint, NODE_H, NODE_W } from './recipeGraphUtils';
import { NodeLiveState, RecipeNodeCard } from './RecipeNodeCard';
import { RecipeCanvasEdges } from './RecipeCanvasEdges';
import { RecipeQuickAddPopover } from './RecipeQuickAddPopover';
import { RecipeRunProgressDock } from './RecipeRunProgressDock';

export interface DraggingLibraryStep {
  kind: RecipeNodeKind;
  clientX: number;
  clientY: number;
}

interface QuickAddTarget {
  screenX: number;
  screenY: number;
  title: string;
  specs: ReturnType<typeof getCompatibleNextSpecs>;
  mode:
    | { type: 'splice'; edgeId: string }
    | { type: 'after'; nodeId: string };
}

interface RecipeCanvasStageProps {
  nodes: RecipeNode[];
  edges: RecipeEdge[];
  orderedChainIds: string[];
  selectedNodeId: string | null;
  nextCounter: number;
  liveStates: Record<string, NodeLiveState>;
  isRunning: boolean;
  runningDetail: string;
  runningPercent: number | null;
  fitTrigger: number;
  draggingLibraryStep: DraggingLibraryStep | null;
  onSelectNode: (id: string | null) => void;
  onMoveNode: (id: string, x: number, y: number) => void;
  onConnectNodes: (fromId: string, toId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onInsertOnEdge: (edgeId: string, kind: RecipeNodeKind) => void;
  onInsertAfterNode: (nodeId: string, kind: RecipeNodeKind) => void;
  onDropLibraryStep: (
    kind: RecipeNodeKind,
    canvasX: number,
    canvasY: number,
    spliceEdgeId?: string
  ) => void;
  onTidyUp: () => void;
  onCancelRun: () => void;
}

export const RecipeCanvasStage: React.FC<RecipeCanvasStageProps> = ({
  nodes,
  edges,
  orderedChainIds,
  selectedNodeId,
  nextCounter,
  liveStates,
  isRunning,
  runningDetail,
  runningPercent,
  fitTrigger,
  draggingLibraryStep,
  onSelectNode,
  onMoveNode,
  onConnectNodes,
  onDeleteEdge,
  onInsertOnEdge,
  onInsertAfterNode,
  onDropLibraryStep,
  onTidyUp,
  onCancelRun,
}) => {
  const isDark = useIsDarkMode();
  const stageRef = useRef<HTMLDivElement>(null);
  const wireCompletedRef = useRef(false);
  const [pan, setPan] = useState({ x: 32, y: 24 });
  const [zoom, setZoom] = useState(1);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [quickAdd, setQuickAdd] = useState<QuickAddTarget | null>(null);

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
    moved: boolean;
  } | null>(null);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const outgoingSet = useMemo(() => new Set(edges.map((e) => e.fromNode)), [edges]);
  const stepIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    orderedChainIds.forEach((id, i) => m.set(id, i + 1));
    return m;
  }, [orderedChainIds]);

  const toCanvasCoords = useCallback(
    (clientX: number, clientY: number) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
      };
    },
    [pan.x, pan.y, zoom]
  );

  const clampPopoverPos = useCallback((clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: 80, y: 80 };
    return {
      x: Math.max(12, Math.min(rect.width - 284, clientX - rect.left + 8)),
      y: Math.max(12, Math.min(rect.height - 320, clientY - rect.top + 8)),
    };
  }, []);

  const handleFitView = useCallback(() => {
    if (nodes.length === 0 || !stageRef.current) {
      setPan({ x: 32, y: 24 });
      setZoom(1);
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    const minX = Math.min(...nodes.map((n) => n.x));
    const minY = Math.min(...nodes.map((n) => n.y));
    const maxX = Math.max(...nodes.map((n) => n.x + NODE_W));
    const maxY = Math.max(...nodes.map((n) => n.y + NODE_H));
    const pad = 76;
    const scaleX = (rect.width - pad * 2) / Math.max(1, maxX - minX);
    const scaleY = (rect.height - pad * 2) / Math.max(1, maxY - minY);
    const nextZoom = Math.max(0.55, Math.min(1.0, Math.min(scaleX, scaleY)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setZoom(nextZoom);
    setPan({
      x: Math.round(rect.width / 2 - cx * nextZoom),
      y: Math.round(rect.height / 2 - cy * nextZoom),
    });
  }, [nodes]);

  useEffect(() => {
    if (fitTrigger > 0) handleFitView();
  }, [fitTrigger, handleFitView]);

  const dragSpliceEdge = useMemo(() => {
    if (!draggingLibraryStep || !stageRef.current) return null;
    const rect = stageRef.current.getBoundingClientRect();
    if (
      draggingLibraryStep.clientX < rect.left ||
      draggingLibraryStep.clientX > rect.right ||
      draggingLibraryStep.clientY < rect.top ||
      draggingLibraryStep.clientY > rect.bottom
    ) {
      return null;
    }
    const pt = toCanvasCoords(draggingLibraryStep.clientX, draggingLibraryStep.clientY);
    const edge = findClosestEdgeToPoint(nodes, edges, pt.x, pt.y, 48);
    if (!edge) return null;
    const from = nodeMap.get(edge.fromNode);
    const to = nodeMap.get(edge.toNode);
    if (!from || !to) return null;
    return canConnectNodeKinds(from.kind, draggingLibraryStep.kind) &&
      canConnectNodeKinds(draggingLibraryStep.kind, to.kind)
      ? edge
      : null;
  }, [draggingLibraryStep, nodes, edges, nodeMap, toCanvasCoords]);

  const dragSpliceRef = useRef<RecipeEdge | null>(null);
  dragSpliceRef.current = dragSpliceEdge;

  useEffect(() => {
    if (!draggingLibraryStep) return;
    const onUp = (ev: PointerEvent) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      if (
        ev.clientX >= rect.left &&
        ev.clientX <= rect.right &&
        ev.clientY >= rect.top &&
        ev.clientY <= rect.bottom
      ) {
        const pt = toCanvasCoords(ev.clientX, ev.clientY);
        onDropLibraryStep(draggingLibraryStep.kind, pt.x, pt.y, dragSpliceRef.current?.id);
      }
    };
    window.addEventListener('pointerup', onUp, { once: true });
    return () => window.removeEventListener('pointerup', onUp);
  }, [Boolean(draggingLibraryStep), draggingLibraryStep?.kind, toCanvasCoords, onDropLibraryStep]);

  const openQuickAddAfter = useCallback(
    (nodeId: string, clientX: number, clientY: number) => {
      const src = nodeMap.get(nodeId);
      if (!src) return;
      const pos = clampPopoverPos(clientX, clientY);
      setQuickAdd({
        screenX: pos.x,
        screenY: pos.y,
        title: `After ${getNodeSpec(src.kind).label}`,
        specs: getCompatibleNextSpecs(src.kind, nodes),
        mode: { type: 'after', nodeId },
      });
    },
    [nodeMap, nodes, clampPopoverPos]
  );

  const openQuickAddOnEdge = useCallback(
    (edge: RecipeEdge, clientX: number, clientY: number) => {
      const from = nodeMap.get(edge.fromNode);
      const to = nodeMap.get(edge.toNode);
      if (!from || !to) return;
      const pos = clampPopoverPos(clientX, clientY);
      setQuickAdd({
        screenX: pos.x,
        screenY: pos.y,
        title: 'Insert Step Between',
        specs: getCompatibleSpliceSpecs(from.kind, to.kind, nodes),
        mode: { type: 'splice', edgeId: edge.id },
      });
    },
    [nodeMap, nodes, clampPopoverPos]
  );

  useEffect(() => {
    if (!draggingNode && !panning && !draftWire) return;

    const onMove = (e: PointerEvent) => {
      if (draggingNode) {
        onMoveNode(
          draggingNode.id,
          Math.round(draggingNode.origX + (e.clientX - draggingNode.startClientX) / zoom),
          Math.round(draggingNode.origY + (e.clientY - draggingNode.startClientY) / zoom)
        );
      } else if (panning) {
        setPan({
          x: panning.origPanX + (e.clientX - panning.startClientX),
          y: panning.origPanY + (e.clientY - panning.startClientY),
        });
      } else if (draftWire) {
        const pt = toCanvasCoords(e.clientX, e.clientY);
        setDraftWire((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y, moved: true } : null));
      }
    };

    const onUp = (e: PointerEvent) => {
      if (draftWire && draftWire.moved && !wireCompletedRef.current) {
        openQuickAddAfter(draftWire.fromNodeId, e.clientX, e.clientY);
      }
      wireCompletedRef.current = false;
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
  }, [draggingNode, panning, draftWire, zoom, toCanvasCoords, onMoveNode, openQuickAddAfter]);

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    setQuickAdd(null);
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
    setQuickAdd(null);
    const target = nodeMap.get(nodeId);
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
    setQuickAdd(null);
    wireCompletedRef.current = false;
    const pt = toCanvasCoords(e.clientX, e.clientY);
    setDraftWire({ fromNodeId, x2: pt.x, y2: pt.y, moved: false });
  };

  const handleCompleteWire = (e: React.PointerEvent, toNodeId: string) => {
    e.stopPropagation();
    wireCompletedRef.current = true;
    if (draftWire && draftWire.fromNodeId !== toNodeId) {
      onConnectNodes(draftWire.fromNodeId, toNodeId);
    }
    setDraftWire(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      setZoom((z) => Math.max(0.5, Math.min(1.5, Number((z * factor).toFixed(2)))));
    }
  };

  const draftFromNode = draftWire ? (nodeMap.get(draftWire.fromNodeId) ?? null) : null;

  return (
    <div
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      onWheel={handleWheel}
      className="relative flex-1 min-h-0 overflow-hidden bg-[#f6f8fb] dark:bg-[#1b1b1e] cursor-grab active:cursor-grabbing"
      style={{
        backgroundImage: isDark
          ? 'radial-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px)'
          : 'radial-gradient(rgba(15, 23, 42, 0.11) 1px, transparent 1px)',
        backgroundSize: `${22 * zoom}px ${22 * zoom}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`,
      }}
    >
      <div
        className="absolute inset-0 origin-top-left"
        style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }}
      >
        <RecipeCanvasEdges
          edges={edges}
          nodeMap={nodeMap}
          isDark={isDark}
          hoveredEdgeId={hoveredEdgeId}
          dragSpliceEdgeId={dragSpliceEdge?.id ?? null}
          isDraggingLibraryStep={Boolean(draggingLibraryStep)}
          liveStates={liveStates}
          draftFromNode={draftFromNode}
          draftWire={draftWire}
          onHoverEdge={setHoveredEdgeId}
          onInsertOnEdge={openQuickAddOnEdge}
          onDeleteEdge={onDeleteEdge}
        />

        {nodes.map((node) => (
          <RecipeNodeCard
            key={node.id}
            node={node}
            stepIndex={stepIndexMap.get(node.id) ?? null}
            selected={selectedNodeId === node.id}
            nextCounter={nextCounter}
            hasOutgoingEdge={outgoingSet.has(node.id)}
            liveState={liveStates[node.id]}
            canAcceptDropWire={Boolean(
              draftFromNode &&
                draftFromNode.id !== node.id &&
                canConnectNodeKinds(draftFromNode.kind, node.kind)
            )}
            onPointerDownNode={handleNodePointerDown}
            onStartWire={handleStartWire}
            onCompleteWire={handleCompleteWire}
            onOpenQuickAddAfter={openQuickAddAfter}
          />
        ))}
      </div>

      {quickAdd && (
        <RecipeQuickAddPopover
          x={quickAdd.screenX}
          y={quickAdd.screenY}
          title={quickAdd.title}
          specs={quickAdd.specs}
          onPick={(kind) => {
            if (quickAdd.mode.type === 'splice') {
              onInsertOnEdge(quickAdd.mode.edgeId, kind);
            } else {
              onInsertAfterNode(quickAdd.mode.nodeId, kind);
            }
          }}
          onClose={() => setQuickAdd(null)}
        />
      )}

      {/* Bottom-left zoom & Tidy Up dock */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-4 left-4 z-30 flex items-center gap-0.5 rounded-xl bg-white/95 dark:bg-[#25252b]/95 backdrop-blur-md border border-slate-900/[0.08] dark:border-transparent shadow-[0_6px_20px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.48)] p-1"
      >
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
          aria-label="Zoom out"
          className="h-7 w-7 rounded-lg text-slate-600 dark:text-[#b4b4c0] hover:text-[#141416] dark:hover:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center justify-center cursor-pointer"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="px-1.5 text-[11px] font-medium tabular-nums text-slate-600 dark:text-[#d4d4dc] min-w-[40px] text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
          aria-label="Zoom in"
          className="h-7 w-7 rounded-lg text-slate-600 dark:text-[#b4b4c0] hover:text-[#141416] dark:hover:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center justify-center cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleFitView}
          title="Fit steps to screen"
          className="h-7 w-7 rounded-lg text-slate-600 dark:text-[#b4b4c0] hover:text-[#141416] dark:hover:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center justify-center cursor-pointer"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <span className="h-4 w-px bg-slate-900/[0.08] dark:bg-white/[0.08] mx-0.5" />
        <button
          type="button"
          onClick={onTidyUp}
          title="Arrange steps neatly"
          className="h-7 px-2.5 rounded-lg text-[11px] font-medium text-slate-700 dark:text-[#d4d4de] hover:text-[#141416] dark:hover:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>Tidy Up</span>
        </button>
      </div>

      {isRunning ? (
        <RecipeRunProgressDock
          detail={runningDetail}
          percent={runningPercent}
          onCancel={onCancelRun}
        />
      ) : (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 hidden lg:block">
          <span className="text-[11px] text-slate-400 dark:text-[#868692] bg-white/85 dark:bg-[#252529]/90 backdrop-blur-sm px-3 py-1 rounded-xl border border-slate-900/[0.05] dark:border-transparent">
            Hover a wire to insert · Drop files or a folder anywhere to run
          </span>
        </div>
      )}
    </div>
  );
};
