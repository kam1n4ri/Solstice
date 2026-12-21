import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FolderInput,
  PanelLeft,
  Play,
  Square,
  Upload,
} from 'lucide-react';
import {
  RecipeDefinition,
  RecipeNodeKind,
  RecipeRunResult,
  ToolId,
} from '@shared/types';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import {
  canConnectNodeKinds,
  getGroupIconWellClass,
  getNodeSpec,
} from './recipeNodeCatalog';
import {
  computeOrderedChainIds,
  smartInsertNode,
  tidyRecipeLayout,
} from './recipeGraphUtils';
import { RECIPE_NODE_ICONS } from './recipeNodeIcons';
import { DraggingLibraryStep, RecipeCanvasStage } from './RecipeCanvasStage';
import { RecipeStepLibrary } from './RecipeStepLibrary';
import { RecipeInspectorPanel } from './RecipeInspectorPanel';
import { NodeLiveState } from './RecipeNodeCard';
import { RecipeRunResultBanner } from './RecipeRunResultBanner';
import { cn } from '@/lib/utils';

interface RecipeBuilderViewProps {
  recipe: RecipeDefinition;
  isRunning: boolean;
  runningDetail: string;
  runningPercent: number | null;
  liveStates: Record<string, NodeLiveState>;
  lastResult: RecipeRunResult | null;
  onChangeRecipe: (next: RecipeDefinition) => void;
  onSave: (recipe: RecipeDefinition) => Promise<void>;
  onRunWithFiles: (recipe: RecipeDefinition, paths?: string[]) => Promise<void>;
  onRunWithFolder: (recipe: RecipeDefinition) => Promise<void>;
  onCancelRun: () => Promise<void>;
  onBack: () => void;
  onOpenOutput: (tool: ToolId, filePath: string) => void;
  onRevealPath: (filePath: string) => void;
  onDismissResult: () => void;
  onNotify: (msg: string) => void;
}

export const RecipeBuilderView: React.FC<RecipeBuilderViewProps> = ({
  recipe,
  isRunning,
  runningDetail,
  runningPercent,
  liveStates,
  lastResult,
  onChangeRecipe,
  onSave,
  onRunWithFiles,
  onRunWithFolder,
  onCancelRun,
  onBack,
  onOpenOutput,
  onRevealPath,
  onDismissResult,
  onNotify,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [draggingLibraryStep, setDraggingLibraryStep] =
    useState<DraggingLibraryStep | null>(null);

  const selectedNode = recipe.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const orderedChainIds = useMemo(() => computeOrderedChainIds(recipe), [recipe]);

  useEffect(() => {
    const id = window.setTimeout(() => setFitTrigger((c) => c + 1), 30);
    return () => window.clearTimeout(id);
  }, [recipe.id]);

  useTauriFileDrop({
    enabled: true,
    onDropPaths: (paths) => {
      if (paths.length > 0 && !isRunning) onRunWithFiles(recipe, paths);
    },
    onDragChange: setIsDraggingFiles,
  });

  // Track pointer while dragging a step card out of the Step Library
  useEffect(() => {
    if (!draggingLibraryStep) return;
    const onMove = (e: PointerEvent) => {
      setDraggingLibraryStep((prev) =>
        prev ? { ...prev, clientX: e.clientX, clientY: e.clientY } : null
      );
    };
    const onUp = () => setDraggingLibraryStep(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [Boolean(draggingLibraryStep)]);

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      // Auto-heal the chain if deleting a middle step whose neighbors can still connect
      const inEdge = recipe.edges.find((e) => e.toNode === nodeId);
      const outEdge = recipe.edges.find((e) => e.fromNode === nodeId);
      let nextEdges = recipe.edges.filter(
        (e) => e.fromNode !== nodeId && e.toNode !== nodeId
      );
      if (inEdge && outEdge) {
        const prevNode = recipe.nodes.find((n) => n.id === inEdge.fromNode);
        const nextNode = recipe.nodes.find((n) => n.id === outEdge.toNode);
        if (prevNode && nextNode && canConnectNodeKinds(prevNode.kind, nextNode.kind)) {
          nextEdges = [
            ...nextEdges,
            {
              id: `e_${prevNode.id}_${nextNode.id}`,
              fromNode: prevNode.id,
              toNode: nextNode.id,
            },
          ];
        }
      }
      onChangeRecipe({
        ...recipe,
        nodes: recipe.nodes.filter((n) => n.id !== nodeId),
        edges: nextEdges,
      });
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
    },
    [recipe, selectedNodeId, onChangeRecipe]
  );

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
  }, [selectedNodeId, recipe.nodes, handleDeleteNode]);

  const handleSave = async () => {
    await onSave(recipe);
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1600);
  };

  const handleMoveNode = useCallback(
    (id: string, x: number, y: number) => {
      onChangeRecipe({
        ...recipe,
        nodes: recipe.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
      });
    },
    [recipe, onChangeRecipe]
  );

  const handleConnectNodes = useCallback(
    (fromId: string, toId: string) => {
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
      const filtered = recipe.edges.filter(
        (e) => e.fromNode !== fromId && e.toNode !== toId
      );
      onChangeRecipe({
        ...recipe,
        edges: [...filtered, { id: `e_${fromId}_${toId}`, fromNode: fromId, toNode: toId }],
      });
    },
    [recipe, onChangeRecipe, onNotify]
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      onChangeRecipe({
        ...recipe,
        edges: recipe.edges.filter((e) => e.id !== edgeId),
      });
    },
    [recipe, onChangeRecipe]
  );

  const handleQuickAddFromLibrary = useCallback(
    (kind: RecipeNodeKind) => {
      const { recipe: next, newNodeId } = smartInsertNode(recipe, kind, {
        selectedNodeId,
      });
      onChangeRecipe(next);
      setSelectedNodeId(newNodeId);
    },
    [recipe, selectedNodeId, onChangeRecipe]
  );

  const handleInsertOnEdge = useCallback(
    (edgeId: string, kind: RecipeNodeKind) => {
      const { recipe: next, newNodeId } = smartInsertNode(recipe, kind, {
        spliceEdgeId: edgeId,
      });
      onChangeRecipe(next);
      setSelectedNodeId(newNodeId);
    },
    [recipe, onChangeRecipe]
  );

  const handleInsertAfterNode = useCallback(
    (nodeId: string, kind: RecipeNodeKind) => {
      const { recipe: next, newNodeId } = smartInsertNode(recipe, kind, {
        afterNodeId: nodeId,
      });
      onChangeRecipe(next);
      setSelectedNodeId(newNodeId);
    },
    [recipe, onChangeRecipe]
  );

  const handleDropLibraryStep = useCallback(
    (kind: RecipeNodeKind, canvasX: number, canvasY: number, spliceEdgeId?: string) => {
      const { recipe: next, newNodeId } = smartInsertNode(recipe, kind, {
        spliceEdgeId: spliceEdgeId ?? null,
        dropPoint: spliceEdgeId ? null : { x: canvasX, y: canvasY },
      });
      onChangeRecipe(next);
      setSelectedNodeId(newNodeId);
    },
    [recipe, onChangeRecipe]
  );

  const handleTidyUp = useCallback(() => {
    onChangeRecipe(tidyRecipeLayout(recipe));
    window.setTimeout(() => setFitTrigger((c) => c + 1), 20);
  }, [recipe, onChangeRecipe]);

  const handleUpdateNodeConfig = (patch: Record<string, unknown>) => {
    if (!selectedNode) return;
    onChangeRecipe({
      ...recipe,
      nodes: recipe.nodes.map((n) =>
        n.id === selectedNode.id ? { ...n, config: { ...n.config, ...patch } } : n
      ),
    });
  };

  const dragGhostSpec = draggingLibraryStep
    ? getNodeSpec(draggingLibraryStep.kind)
    : null;
  const DragGhostIcon = draggingLibraryStep
    ? RECIPE_NODE_ICONS[draggingLibraryStep.kind]
    : null;

  return (
    <div className="relative flex flex-col h-full w-full bg-[#f6f8fb] dark:bg-[#1b1b1e] overflow-hidden">
      {/* Clean top toolbar */}
      <header className="h-14 shrink-0 px-4 bg-white dark:bg-[#232327] border-b border-slate-900/[0.06] dark:border-white/[0.05] flex items-center justify-between gap-3 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#2e2e36] dark:hover:bg-[#383842] text-xs font-medium text-[#141416] dark:text-[#f2f2f6] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Recipes</span>
          </button>

          <button
            type="button"
            onClick={() => setLibraryOpen((v) => !v)}
            title={libraryOpen ? 'Hide Step Library' : 'Show Step Library'}
            className={cn(
              'h-8 px-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0',
              libraryOpen
                ? 'bg-[#141416]/[0.07] dark:bg-white/[0.11] text-[#141416] dark:text-[#f2f2f6]'
                : 'bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#2e2e36] dark:hover:bg-[#383842] text-slate-600 dark:text-[#b4b4c2]'
            )}
          >
            <PanelLeft className="h-3.5 w-3.5" />
            <span>Steps</span>
          </button>

          <input
            type="text"
            value={recipe.name}
            onChange={(e) => onChangeRecipe({ ...recipe, name: e.target.value })}
            placeholder="Recipe name..."
            className="min-w-[140px] max-w-[280px] h-8 px-2.5 rounded-lg bg-transparent hover:bg-[#f6f8fb] focus:bg-[#f6f8fb] dark:hover:bg-[#2c2c32] dark:focus:bg-[#1c1c1f] text-[14px] font-semibold text-[#141416] dark:text-[#f2f2f6] dark:placeholder:text-[#787884] outline-none transition-colors truncate"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSave}
            className="h-8 px-3 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#2e2e36] dark:hover:bg-[#383842] text-xs font-medium text-[#141416] dark:text-[#f2f2f6] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {justSaved && <Check className="h-3.5 w-3.5" />}
            <span>{justSaved ? 'Saved' : 'Save'}</span>
          </button>

          {isRunning ? (
            <button
              type="button"
              onClick={onCancelRun}
              className="h-8 px-3.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Cancel</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onRunWithFolder(recipe)}
                title="Pick a whole folder to run this recipe on"
                className="h-8 px-3 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#2e2e36] dark:hover:bg-[#383842] text-xs font-medium text-[#141416] dark:text-[#f2f2f6] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FolderInput className="h-3.5 w-3.5 text-slate-500 dark:text-[#a6a6b4]" />
                <span>Folder</span>
              </button>
              <button
                type="button"
                onClick={() => onRunWithFiles(recipe)}
                className="h-8 px-3.5 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>Run</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Step Library + Canvas + Inspector */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {libraryOpen && (
          <RecipeStepLibrary
            hasInputNode={recipe.nodes.some((n) => n.kind === 'input_files')}
            hasOutputNode={recipe.nodes.some((n) => n.kind === 'output_save')}
            onQuickAddNode={handleQuickAddFromLibrary}
            onBeginDragStep={(kind, clientX, clientY) =>
              setDraggingLibraryStep({ kind, clientX, clientY })
            }
          />
        )}

        <RecipeCanvasStage
          nodes={recipe.nodes}
          edges={recipe.edges}
          orderedChainIds={orderedChainIds}
          selectedNodeId={selectedNodeId}
          nextCounter={recipe.nextCounter || 1}
          liveStates={liveStates}
          isRunning={isRunning}
          runningDetail={runningDetail}
          runningPercent={runningPercent}
          fitTrigger={fitTrigger}
          draggingLibraryStep={draggingLibraryStep}
          onSelectNode={setSelectedNodeId}
          onMoveNode={handleMoveNode}
          onConnectNodes={handleConnectNodes}
          onDeleteEdge={handleDeleteEdge}
          onInsertOnEdge={handleInsertOnEdge}
          onInsertAfterNode={handleInsertAfterNode}
          onDropLibraryStep={handleDropLibraryStep}
          onTidyUp={handleTidyUp}
          onCancelRun={onCancelRun}
        />

        {selectedNode && (
          <RecipeInspectorPanel
            node={selectedNode}
            nextCounter={recipe.nextCounter || 1}
            onChangeConfig={handleUpdateNodeConfig}
            onChangeNextCounter={(nextCounter) =>
              onChangeRecipe({ ...recipe, nextCounter })
            }
            onDeleteNode={() => handleDeleteNode(selectedNode.id)}
            onClose={() => setSelectedNodeId(null)}
          />
        )}

        {/* Floating Run Result overlay */}
        {lastResult && !isRunning && (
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

      {/* Floating ghost card while dragging a step out of the library */}
      {draggingLibraryStep && dragGhostSpec && DragGhostIcon && (
        <div
          style={{
            transform: `translate3d(${draggingLibraryStep.clientX + 14}px, ${draggingLibraryStep.clientY - 22}px, 0)`,
          }}
          className="pointer-events-none fixed left-0 top-0 z-50 rounded-2xl bg-white/95 dark:bg-[#2a2a32]/95 backdrop-blur-md border border-slate-900/[0.09] dark:border-transparent shadow-[0_18px_40px_-8px_rgba(15,23,42,0.24)] dark:shadow-[0_20px_44px_rgba(0,0,0,0.68)] px-3 py-2 flex items-center gap-2.5"
        >
          <span
            className={cn(
              'h-7 w-7 rounded-lg flex items-center justify-center shrink-0',
              getGroupIconWellClass(dragGhostSpec.group)
            )}
          >
            <DragGhostIcon className="h-3.5 w-3.5" />
          </span>
          <span className="text-[12.5px] font-semibold text-[#141416] dark:text-[#f2f2f6] whitespace-nowrap">
            {dragGhostSpec.label}
          </span>
        </div>
      )}

      {isDraggingFiles && (
        <div className="pointer-events-none absolute inset-0 z-50 bg-white/80 dark:bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-6">
          <div className="rounded-2xl border border-dashed border-[#141416]/35 dark:border-white/30 bg-white dark:bg-[#252529] px-8 py-6 text-center space-y-1.5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.16)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
            <Upload className="h-5 w-5 text-[#141416] dark:text-[#f2f2f6] mx-auto" />
            <p className="text-sm font-semibold text-[#141416] dark:text-[#f2f2f6]">
              Drop files or a folder to run {recipe.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-[#9696a2]">
              Original files stay untouched
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
