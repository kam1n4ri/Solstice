import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RecipeDefinition, RecipeRunResult, ToolId } from '@shared/types';
import {
  RecipeLogoInfo,
  RecipeSampleImageInfo,
  StampLogoPlacement,
} from '@shared/types/recipes';
import { useTauriFileDrop } from '@/lib/useTauriFileDrop';
import { HubToast, HubToastMessage } from '../HubToast';
import { createBlankRecipe } from './recipeNodeCatalog';
import { HubRecipesHome } from './HubRecipesHome';
import { RecipeBuilderView } from './RecipeBuilderView';
import { RecipeDeleteModal } from './RecipeDeleteModal';
import { RecipeLogoPlacementModal } from './RecipeLogoPlacementModal';
import { readPlacementFromConfig } from './logoPlacementGeometry';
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
  const [runningPercent, setRunningPercent] = useState<number | null>(null);
  const [liveStates, setLiveStates] = useState<Record<string, NodeLiveState>>({});
  const [lastHomeResult, setLastHomeResult] = useState<{
    recipeName: string;
    result: RecipeRunResult;
  } | null>(null);
  const [lastBuilderResult, setLastBuilderResult] = useState<RecipeRunResult | null>(null);
  const [hoveredDropCardId, setHoveredDropCardId] = useState<string | null>(null);
  const [isDraggingGlobal, setIsDraggingGlobal] = useState(false);
  const [toast, setToast] = useState<HubToastMessage | null>(null);
  const [pendingLogoPrompt, setPendingLogoPrompt] = useState<{
    recipe: RecipeDefinition;
    nodeId: string;
    paths: string[];
    fromBuilder: boolean;
    logo: RecipeLogoInfo;
    sample: RecipeSampleImageInfo;
    initialPlacement: StampLogoPlacement;
  } | null>(null);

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
        [ev.nodeId]: { status: ev.status, detail: ev.detail, percent: ev.percent },
      }));
      const prefix = ev.itemTotal > 1 ? `(${ev.itemIndex}/${ev.itemTotal}) ` : '';
      setRunningDetail(`${prefix}${ev.detail}`);
      if (typeof ev.percent === 'number') {
        const overall =
          ev.itemTotal > 1
            ? (((ev.itemIndex - 1) + ev.percent / 100) / ev.itemTotal) * 100
            : ev.percent;
        setRunningPercent(overall);
      }
    });
    return () => unsub?.();
  }, []);

  const handleSaveRecipe = useCallback(async (recipe: RecipeDefinition) => {
    const updated = { ...recipe, updatedAt: Date.now() };
    const list = await window.solsticeAPI?.recipesSave?.(updated);
    if (list) setRecipes(list);
    setEditingRecipe((cur) => (cur && cur.id === updated.id ? updated : cur));
  }, []);

  const handleCancelRun = useCallback(async () => {
    setRunningDetail('Canceling...');
    await window.solsticeAPI?.recipesCancelRun?.();
  }, []);

  const executeRecipeNow = useCallback(
    async (
      recipe: RecipeDefinition,
      paths: string[],
      fromBuilder: boolean,
      persistRecipe: boolean
    ) => {
      const toRun = { ...recipe, updatedAt: Date.now() };
      if (persistRecipe) {
        const list = await window.solsticeAPI?.recipesSave?.(toRun);
        if (list) setRecipes(list);
        setEditingRecipe((cur) => (cur && cur.id === toRun.id ? toRun : cur));
      }

      const runId = `run_${Date.now().toString(36)}`;
      activeRunIdRef.current = runId;
      setRunningRecipeId(toRun.id);
      setRunningDetail('Starting...');
      setRunningPercent(5);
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
        if (res.canceled) {
          if (res.outputs.length > 0) {
            if (fromBuilder) setLastBuilderResult(res);
            else setLastHomeResult({ recipeName: toRun.name, result: res });
          }
          showToast(
            res.outputs.length > 0
              ? `Canceled after saving ${res.outputs.length} ${res.outputs.length === 1 ? 'output' : 'outputs'}`
              : 'Recipe canceled'
          );
        } else if (res.success) {
          if (fromBuilder) setLastBuilderResult(res);
          else setLastHomeResult({ recipeName: toRun.name, result: res });
          showToast(
            res.outputs.length === 1
              ? `Created ${res.outputs[0].fileName}`
              : `Created ${res.outputs.length} outputs`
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
        setRunningPercent(null);
      }
    },
    [refreshRecipes, showToast]
  );

  const runRecipe = useCallback(
    async (recipe: RecipeDefinition, explicitPaths?: string[], fromBuilder = false) => {
      if (runningRecipeId) return;
      const paths =
        explicitPaths && explicitPaths.length > 0
          ? explicitPaths
          : (await window.solsticeAPI?.recipesPickInputFiles?.()) || [];
      if (paths.length === 0) return;

      // If this recipe has a Stamp Logo step set to "Place on 1st image", pop up the visual placer on the 1st real image
      const stampNode = recipe.nodes.find(
        (n) =>
          n.kind === 'image_stamp_logo' &&
          Boolean(n.config?.logoId) &&
          n.config?.confirmOnRun !== false
      );
      if (stampNode && window.solsticeAPI?.recipesReadSampleImage && window.solsticeAPI?.recipesReadLogoPreview) {
        const [sample, logo] = await Promise.all([
          window.solsticeAPI.recipesReadSampleImage(paths),
          window.solsticeAPI.recipesReadLogoPreview(
            String(stampNode.config.logoId),
            String(stampNode.config.logoName || '')
          ),
        ]);
        if (sample && logo) {
          setPendingLogoPrompt({
            recipe,
            nodeId: stampNode.id,
            paths,
            fromBuilder,
            logo,
            sample,
            initialPlacement: readPlacementFromConfig(stampNode.config || {}),
          });
          return;
        }
      }

      await executeRecipeNow(recipe, paths, fromBuilder, true);
    },
    [runningRecipeId, executeRecipeNow]
  );

  const runRecipeOnFolder = useCallback(
    async (recipe: RecipeDefinition, fromBuilder = false) => {
      if (runningRecipeId) return;
      const folder = await window.solsticeAPI?.recipesPickInputFolder?.();
      if (!folder) return;
      await runRecipe(recipe, [folder], fromBuilder);
    },
    [runningRecipeId, runRecipe]
  );

  // Drop files or folders directly onto a Recipe card on Home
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
        showToast('Hover over a recipe card while dropping files or a folder to run it.');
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
          runningDetail={runningDetail}
          runningPercent={runningPercent}
          liveStates={liveStates}
          lastResult={lastBuilderResult}
          onChangeRecipe={setEditingRecipe}
          onSave={handleSaveRecipe}
          onRunWithFiles={(rec, paths) => runRecipe(rec, paths, true)}
          onRunWithFolder={(rec) => runRecipeOnFolder(rec, true)}
          onCancelRun={handleCancelRun}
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
            runningPercent={runningPercent}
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
            onRunPickFolder={(rec) => runRecipeOnFolder(rec, false)}
            onCancelRun={handleCancelRun}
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

      {pendingLogoPrompt && (
        <RecipeLogoPlacementModal
          mode="run"
          logo={pendingLogoPrompt.logo}
          initialPlacement={pendingLogoPrompt.initialPlacement}
          initialSample={pendingLogoPrompt.sample}
          onCancel={() => setPendingLogoPrompt(null)}
          onConfirm={({ placement, saveToRecipe, dontAskAgain }) => {
            const prompt = pendingLogoPrompt;
            setPendingLogoPrompt(null);
            const updatedRecipe: RecipeDefinition = {
              ...prompt.recipe,
              nodes: prompt.recipe.nodes.map((n) =>
                n.id === prompt.nodeId
                  ? {
                      ...n,
                      config: {
                        ...n.config,
                        anchorX: placement.anchorX,
                        anchorY: placement.anchorY,
                        offsetXPercent: placement.offsetXPercent,
                        offsetYPercent: placement.offsetYPercent,
                        sizePercent: placement.sizePercent,
                        opacity: placement.opacity,
                        confirmOnRun: dontAskAgain ? false : n.config.confirmOnRun,
                      },
                    }
                  : n
              ),
            };
            void executeRecipeNow(updatedRecipe, prompt.paths, prompt.fromBuilder, saveToRecipe);
          }}
        />
      )}

      <HubToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
};
