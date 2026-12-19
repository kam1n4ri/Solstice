import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RecipeDefinition, RecipeRunResult, ToolId } from '@shared/types';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import { HubToast, HubToastMessage } from '../HubToast';
import { createBlankRecipe } from './recipeNodeCatalog';
import { HubRecipesHome } from './HubRecipesHome';
import { RecipeBuilderView } from './RecipeBuilderView';
import { RecipeDeleteModal } from './RecipeDeleteModal';
import { NodeLiveState } from './RecipeNodeCard';

interface HubRecipesViewProps {
  onLaunchTool: (toolId: ToolId, filePath?: string) => Promise<void>;
}

export const HubRecipesView: React.FC<HubRecipesViewProps> = ({ onLaunchTool }) => {
  const [recipes, setRecipes] = useState<RecipeDefinition[]>([]);
  const [editingRecipe, setEditingRecipe] = useState<RecipeDefinition | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecipeDefinition | null>(null);
  const [runningRecipeId, setRunningRecipeId] = useState<string | null>(null);
  const [runningDetail, setRunningDetail] = useState('');
  const [liveStates, setLiveStates] = useState<Record<string, NodeLiveState>>({});
  const [lastHomeResult, setLastHomeResult] = useState<{
    recipeName: string;
    result: RecipeRunResult;
  } | null>(null);
  const [lastBuilderResult, setLastBuilderResult] = useState<RecipeRunResult | null>(null);
  const [hoveredDropCardId, setHoveredDropCardId] = useState<string | null>(null);
  const [isDraggingGlobal, setIsDraggingGlobal] = useState(false);
  const [toast, setToast] = useState<HubToastMessage | null>(null);

  const activeRunIdRef = useRef<string | null>(null);
  const hoveredCardRef = useRef<string | null>(null);
  hoveredCardRef.current = hoveredDropCardId;

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    const next: HubToastMessage = { message: msg, type };
    setToast(next);
    window.setTimeout(() => setToast((cur) => (cur?.message === msg ? null : cur)), 3400);
  }, []);

  const refreshRecipes = useCallback(async () => {
    const list = await window.solsticeAPI?.recipesList?.();
    if (list) setRecipes(list);
  }, []);

  useEffect(() => {
    refreshRecipes();
  }, [refreshRecipes]);

  useEffect(() => {
    const unsub = window.solsticeAPI?.onRecipeProgress?.((ev) => {
      if (activeRunIdRef.current !== ev.runId) return;
      setLiveStates((prev) => ({
        ...prev,
        [ev.nodeId]: { status: ev.status, detail: ev.detail },
      }));
      const prefix = ev.itemTotal > 1 ? `(${ev.itemIndex}/${ev.itemTotal}) ` : '';
      setRunningDetail(`${prefix}${ev.detail}`);
    });
    return () => unsub?.();
  }, []);

  const handleSaveRecipe = useCallback(
    async (recipe: RecipeDefinition) => {
      const updated = { ...recipe, updatedAt: Date.now() };
      const list = await window.solsticeAPI?.recipesSave?.(updated);
      if (list) setRecipes(list);
      setEditingRecipe((cur) => (cur && cur.id === updated.id ? updated : cur));
    },
    []
  );

  const runRecipe = useCallback(
    async (recipe: RecipeDefinition, explicitPaths?: string[], fromBuilder = false) => {
      if (runningRecipeId) return;
      const paths =
        explicitPaths && explicitPaths.length > 0
          ? explicitPaths
          : (await window.solsticeAPI?.recipesPickInputFiles?.()) || [];
      if (paths.length === 0) return;

      // Save latest edits before executing
      const toRun = { ...recipe, updatedAt: Date.now() };
      await window.solsticeAPI?.recipesSave?.(toRun);

      const runId = `run_${Date.now().toString(36)}`;
      activeRunIdRef.current = runId;
      setRunningRecipeId(toRun.id);
      setRunningDetail('Starting...');
      setLiveStates({});
      if (fromBuilder) setLastBuilderResult(null);
      else setLastHomeResult(null);

      try {
        const res = await window.solsticeAPI?.recipesRun?.(toRun, paths, runId);
        if (!res) return;
        await refreshRecipes();
        setEditingRecipe((cur) =>
          cur && cur.id === toRun.id ? { ...cur, nextCounter: res.nextCounter } : cur
        );
        if (res.success) {
          if (fromBuilder) setLastBuilderResult(res);
          else setLastHomeResult({ recipeName: toRun.name, result: res });
          showToast(
            res.outputs.length === 1
              ? `Created ${res.outputs[0].fileName}`
              : `Created ${res.outputs.length} files`
          );
        } else if (res.error) {
          showToast(res.error, 'error');
        }
      } catch (err) {
        showToast(String(err), 'error');
      } finally {
        activeRunIdRef.current = null;
        setRunningRecipeId(null);
        setRunningDetail('');
      }
    },
    [runningRecipeId, refreshRecipes, showToast]
  );

  // Drop files directly onto a Recipe card on Home
  useTauriFileDrop({
    enabled: !editingRecipe,
    onDropPaths: (paths) => {
      if (paths.length === 0 || runningRecipeId) return;
      const target =
        recipes.find((r) => r.id === hoveredCardRef.current) ||
        (recipes.length === 1 ? recipes[0] : null);
      if (target) {
        runRecipe(target, paths, false);
      } else {
        showToast('Hover over a recipe card while dropping files to run it.');
      }
    },
    onDragChange: setIsDraggingGlobal,
  });

  const handleCreateNew = () => {
    const blank = createBlankRecipe();
    setLastBuilderResult(null);
    setLiveStates({});
    setEditingRecipe(blank);
  };

  const handleDuplicate = async (recipe: RecipeDefinition) => {
    const now = Date.now();
    const copy: RecipeDefinition = {
      ...recipe,
      id: `recipe_${now.toString(36)}`,
      name: `${recipe.name} Copy`,
      nextCounter: 1,
      runCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    const list = await window.solsticeAPI?.recipesSave?.(copy);
    if (list) setRecipes(list);
    showToast(`Duplicated "${recipe.name}"`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const list = await window.solsticeAPI?.recipesDelete?.(deleteTarget.id);
    if (list) setRecipes(list);
    showToast(`Deleted "${deleteTarget.name}"`);
    setDeleteTarget(null);
  };

  const handleRevealPath = (filePath: string) => {
    window.solsticeAPI?.revealInFolder?.(filePath);
  };

  return (
    <div className="relative h-full w-full flex flex-col min-h-0">
      {editingRecipe ? (
        <RecipeBuilderView
          recipe={editingRecipe}
          isRunning={runningRecipeId === editingRecipe.id}
          liveStates={liveStates}
          lastResult={lastBuilderResult}
          onChangeRecipe={setEditingRecipe}
          onSave={handleSaveRecipe}
          onRunWithFiles={(rec, paths) => runRecipe(rec, paths, true)}
          onBack={async () => {
            await refreshRecipes();
            setEditingRecipe(null);
          }}
          onOpenOutput={(tool, path) => {
            onLaunchTool(tool, path);
          }}
          onRevealPath={handleRevealPath}
          onDismissResult={() => setLastBuilderResult(null)}
          onNotify={(m) => showToast(m, 'error')}
        />
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto [scrollbar-gutter:stable]">
          <HubRecipesHome
            recipes={recipes}
            runningRecipeId={runningRecipeId}
            runningDetail={runningDetail}
            hoveredDropCardId={hoveredDropCardId}
            isDraggingGlobal={isDraggingGlobal}
            lastResult={lastHomeResult}
            onCreateNew={handleCreateNew}
            onEdit={(rec) => {
              setLastBuilderResult(null);
              setLiveStates({});
              setEditingRecipe(rec);
            }}
            onDuplicate={handleDuplicate}
            onRequestDelete={setDeleteTarget}
            onRunPickFiles={(rec) => runRecipe(rec, undefined, false)}
            onHoverDropCard={setHoveredDropCardId}
            onOpenOutput={(tool, path) => {
              onLaunchTool(tool, path);
            }}
            onRevealPath={handleRevealPath}
            onDismissResult={() => setLastHomeResult(null)}
          />
        </div>
      )}

      {deleteTarget && (
        <RecipeDeleteModal
          recipeName={deleteTarget.name}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}

      <HubToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};
