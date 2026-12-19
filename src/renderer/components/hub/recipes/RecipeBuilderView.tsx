import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Loader2, Play, Plus, Upload } from 'lucide-react';
import {
  RecipeDefinition,
  RecipeNode,
  RecipeNodeKind,
  RecipeRunResult,
  ToolId,
} from '@shared/types';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import { canConnectNodeKinds, getNodeSpec } from './recipeNodeCatalog';
import { RecipeAddNodePopover } from './RecipeAddNodePopover';
import { RecipeCanvasStage } from './RecipeCanvasStage';
import { RecipeInspectorPanel } from './RecipeInspectorPanel';
import { NodeLiveState } from './RecipeNodeCard';
import { RecipeRunResultBanner } from './RecipeRunResultBanner';

interface RecipeBuilderViewProps {
  recipe: RecipeDefinition;
  isRunning: boolean;
  liveStates: Record<string, NodeLiveState>;
  lastResult: RecipeRunResult | null;
  onChangeRecipe: (next: RecipeDefinition) => void;
  onSave: (recipe: RecipeDefinition) => Promise<void>;
  onRunWithFiles: (recipe: RecipeDefinition, paths?: string[]) => Promise<void>;
  onBack: () => void;
  onOpenOutput: (tool: ToolId, filePath: string) => void;
  onRevealPath: (filePath: string) => void;
  onDismissResult: () => void;
  onNotify: (msg: string) => void;
}

export const RecipeBuilderView: React.FC<RecipeBuilderViewProps> = ({
  recipe,
  isRunning,
  liveStates,
  lastResult,
  onChangeRecipe,
  onSave,
  onRunWithFiles,
  onBack,
  onOpenOutput,
  onRevealPath,
  onDismissResult,
  onNotify,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const selectedNode = recipe.nodes.find((n) => n.id === selectedNodeId) ?? null;

  useTauriFileDrop({
    enabled: true,
    onDropPaths: (paths) => {
      if (paths.length > 0 && !isRunning) onRunWithFiles(recipe, paths);
    },
    onDragChange: setIsDraggingFiles,
  });

  // Allow Delete/Backspace to remove selected non-input node
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
        const target = recipe.nodes.find((n) => n.id === selectedNodeId);
        if (target && target.kind !== 'input_files') {
          e.preventDefault();
          handleDeleteNode(selectedNodeId);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNodeId, recipe]);

  const handleSave = async () => {
    await onSave(recipe);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1600);
  };

  const handleMoveNode = (id: string, x: number, y: number) => {
    onChangeRecipe({
      ...recipe,
      nodes: recipe.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
    });
  };

  const handleConnectNodes = (fromId: string, toId: string) => {
    const from = recipe.nodes.find((n) => n.id === fromId);
    const to = recipe.nodes.find((n) => n.id === toId);
    if (!from || !to) return;
    if (!canConnectNodeKinds(from.kind, to.kind)) {
      const fSpec = getNodeSpec(from.kind);
      const tSpec = getNodeSpec(to.kind);
      onNotify(
        `Cannot connect ${fSpec.label} (${fSpec.outputPort ?? 'none'}) to ${tSpec.label} (${tSpec.inputPort ?? 'none'}).`
      );
      return;
    }
    // Keep clean 1-to-1 linear chain: replace any previous outgoing from `fromId` or incoming to `toId`
    const filtered = recipe.edges.filter(
      (e) => e.fromNode !== fromId && e.toNode !== toId
    );
    const nextEdge = {
      id: `e_${fromId}_${toId}`,
      fromNode: fromId,
      toNode: toId,
    };
    onChangeRecipe({ ...recipe, edges: [...filtered, nextEdge] });
  };

  const handleDeleteEdge = (edgeId: string) => {
    onChangeRecipe({
      ...recipe,
      edges: recipe.edges.filter((e) => e.id !== edgeId),
    });
  };

  const handleAddNode = (kind: RecipeNodeKind) => {
    const spec = getNodeSpec(kind);
    const newId = `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

    // Place neatly near selected node or in the middle of the canvas
    const anchor = selectedNode ?? recipe.nodes[recipe.nodes.length - 1];
    const x = anchor ? Math.min(920, anchor.x + 280) : 340;
    const y = anchor ? anchor.y : 170;

    const newNode: RecipeNode = {
      id: newId,
      kind,
      x,
      y,
      config: { ...spec.defaultConfig },
    };

    let nextEdges = [...recipe.edges];
    if (selectedNode && canConnectNodeKinds(selectedNode.kind, kind)) {
      const existingOut = nextEdges.find((e) => e.fromNode === selectedNode.id);
      nextEdges = nextEdges.filter((e) => e.fromNode !== selectedNode.id);
      nextEdges.push({ id: `e_${selectedNode.id}_${newId}`, fromNode: selectedNode.id, toNode: newId });
      if (existingOut) {
        const downstream = recipe.nodes.find((n) => n.id === existingOut.toNode);
        if (downstream && canConnectNodeKinds(kind, downstream.kind)) {
          nextEdges.push({
            id: `e_${newId}_${downstream.id}`,
            fromNode: newId,
            toNode: downstream.id,
          });
        }
      }
    }

    onChangeRecipe({
      ...recipe,
      nodes: [...recipe.nodes, newNode],
      edges: nextEdges,
    });
    setSelectedNodeId(newId);
  };

  const handleDeleteNode = (nodeId: string) => {
    onChangeRecipe({
      ...recipe,
      nodes: recipe.nodes.filter((n) => n.id !== nodeId),
      edges: recipe.edges.filter((e) => e.fromNode !== nodeId && e.toNode !== nodeId),
    });
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const handleUpdateNodeConfig = (patch: Record<string, unknown>) => {
    if (!selectedNode) return;
    onChangeRecipe({
      ...recipe,
      nodes: recipe.nodes.map((n) =>
        n.id === selectedNode.id ? { ...n, config: { ...n.config, ...patch } } : n
      ),
    });
  };

  return (
    <div className="relative flex flex-col h-full w-full bg-[#f6f8fb] overflow-hidden">
      {/* Clean top toolbar */}
      <header className="h-14 shrink-0 px-5 bg-white border-b border-slate-900/[0.06] flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-xs font-medium text-[#141416] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Recipes</span>
          </button>

          <input
            type="text"
            value={recipe.name}
            onChange={(e) => onChangeRecipe({ ...recipe, name: e.target.value })}
            placeholder="Recipe name..."
            className="min-w-[140px] max-w-[280px] h-8 px-2.5 rounded-lg bg-transparent hover:bg-[#f6f8fb] focus:bg-[#f6f8fb] text-[14px] font-semibold text-[#141416] outline-none transition-colors truncate"
          />

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setAddOpen((v) => !v)}
              className="h-8 px-3 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-xs font-medium text-[#141416] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Step</span>
            </button>

            {addOpen && (
              <RecipeAddNodePopover
                hasInputNode={recipe.nodes.some((n) => n.kind === 'input_files')}
                hasOutputNode={recipe.nodes.some((n) => n.kind === 'output_save')}
                onAddNode={handleAddNode}
                onClose={() => setAddOpen(false)}
              />
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSave}
            className="h-8 px-3 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-xs font-medium text-[#141416] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {justSaved && <Check className="h-3.5 w-3.5" />}
            <span>{justSaved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            disabled={isRunning}
            onClick={() => onRunWithFiles(recipe)}
            className="h-8 px-3.5 rounded-xl bg-[#141416] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isRunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3 w-3 fill-current" />
            )}
            <span>{isRunning ? 'Running...' : 'Run Recipe'}</span>
          </button>
        </div>
      </header>

      {/* Main canvas + optional right inspector */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        <RecipeCanvasStage
          nodes={recipe.nodes}
          edges={recipe.edges}
          selectedNodeId={selectedNodeId}
          nextCounter={recipe.nextCounter || 1}
          liveStates={liveStates}
          onSelectNode={setSelectedNodeId}
          onMoveNode={handleMoveNode}
          onConnectNodes={handleConnectNodes}
          onDeleteEdge={handleDeleteEdge}
        />

        {selectedNode && (
          <RecipeInspectorPanel
            node={selectedNode}
            nextCounter={recipe.nextCounter || 1}
            onChangeConfig={handleUpdateNodeConfig}
            onChangeNextCounter={(nextCounter) => onChangeRecipe({ ...recipe, nextCounter })}
            onDeleteNode={() => handleDeleteNode(selectedNode.id)}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {/* Floating Run Result overlay at bottom right of canvas */}
        {lastResult && (
          <div className="absolute bottom-4 right-4 z-30 w-[360px] max-w-[calc(100%-2rem)]">
            <RecipeRunResultBanner
              recipeName={recipe.name}
              result={lastResult}
              onOpenOutput={onOpenOutput}
              onRevealPath={onRevealPath}
              onDismiss={onDismissResult}
            />
          </div>
        )}
      </div>

      {isDraggingFiles && (
        <div className="pointer-events-none absolute inset-0 z-50 bg-white/80 backdrop-blur-[2px] flex items-center justify-center p-6">
          <div className="rounded-2xl border border-dashed border-[#141416]/35 bg-white px-8 py-6 text-center space-y-1.5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.16)]">
            <Upload className="h-5 w-5 text-[#141416] mx-auto" />
            <p className="text-sm font-semibold text-[#141416]">Drop files to run {recipe.name}</p>
            <p className="text-xs text-slate-500">Original files stay untouched</p>
          </div>
        </div>
      )}
    </div>
  );
};
