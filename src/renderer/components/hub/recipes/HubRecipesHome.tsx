import React, { useState } from 'react';
import {
  ArrowRight,
  Copy,
  FolderInput,
  Loader2,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Square,
  Trash2,
  Upload,
  Workflow,
} from 'lucide-react';
import { RecipeDefinition, RecipeRunResult, ToolId } from '@shared/types';
import { orderedStepLabels, previewNamePattern } from './recipeNodeCatalog';
import { RecipeRunResultBanner } from './RecipeRunResultBanner';
import { cn } from '@/lib/utils';

interface HubRecipesHomeProps {
  recipes: RecipeDefinition[];
  runningRecipeId: string | null;
  runningDetail: string;
  runningPercent: number | null;
  hoveredDropCardId: string | null;
  isDraggingGlobal: boolean;
  lastResult: { recipeName: string; result: RecipeRunResult } | null;
  onCreateNew: () => void;
  onEdit: (recipe: RecipeDefinition) => void;
  onDuplicate: (recipe: RecipeDefinition) => void;
  onRequestDelete: (recipe: RecipeDefinition) => void;
  onRunPickFiles: (recipe: RecipeDefinition) => void;
  onRunPickFolder: (recipe: RecipeDefinition) => void;
  onCancelRun: () => void;
  onHoverDropCard: (id: string | null) => void;
  onOpenOutput: (tool: ToolId, filePath: string) => void;
  onRevealPath: (filePath: string) => void;
  onDismissResult: () => void;
}

export const HubRecipesHome: React.FC<HubRecipesHomeProps> = ({
  recipes,
  runningRecipeId,
  runningDetail,
  runningPercent,
  hoveredDropCardId,
  isDraggingGlobal,
  lastResult,
  onCreateNew,
  onEdit,
  onDuplicate,
  onRequestDelete,
  onRunPickFiles,
  onRunPickFolder,
  onCancelRun,
  onHoverDropCard,
  onOpenOutput,
  onRevealPath,
  onDismissResult,
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  return (
    <div
      className="w-full px-8 pt-6 pb-12 max-w-5xl mx-auto space-y-6"
      onClick={() => setOpenMenuId(null)}
    >
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-[22px] font-semibold text-on-surface tracking-[-0.02em]">
              Recipes
            </h1>
            {recipes.length > 0 && (
              <span className="text-xs text-slate-400 dark:text-[#7a7a86]">{recipes.length}</span>
            )}
          </div>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Build reusable visual flows once, then drop files or entire folders to run them automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="h-9 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-[#2a2a30] text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.28)] border border-outline-variant/25 dark:border-transparent hover:bg-white dark:hover:bg-[#34343c] active:scale-[0.98] inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Recipe</span>
        </button>
      </header>

      {/* Run Result Banner */}
      {lastResult && (
        <RecipeRunResultBanner
          recipeName={lastResult.recipeName}
          result={lastResult.result}
          onOpenOutput={onOpenOutput}
          onRevealPath={onRevealPath}
          onDismiss={onDismissResult}
        />
      )}

      {/* Clean empty state */}
      {recipes.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#252529] border border-slate-900/[0.055] dark:border-transparent shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.3)] px-8 py-16 text-center space-y-4">
          <div className="h-11 w-11 rounded-2xl bg-[#f6f8fb] dark:bg-[#313138] text-slate-500 dark:text-[#a2a2ae] flex items-center justify-center mx-auto">
            <Workflow className="h-5 w-5" />
          </div>
          <div className="space-y-1.5 max-w-sm mx-auto">
            <h2 className="text-[15px] font-semibold text-[#141416] dark:text-[#f2f2f6]">
              No recipes yet
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#9696a2] leading-relaxed">
              Connect steps on a visual canvas — like batch AI upscaling a folder of photos, or turning a PDF into crisp images and rebuilding it automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateNew}
            className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white text-white dark:text-[#141416] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Recipe</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recipes.map((recipe) => {
            const steps = orderedStepLabels(recipe);
            const outputNode = recipe.nodes.find((n) => n.kind === 'output_save');
            const pattern = String(outputNode?.config?.namePattern || '{name}');
            const nextPreview = previewNamePattern(pattern, recipe.nextCounter || 1);
            const isRunning = runningRecipeId === recipe.id;
            const isDropTarget = isDraggingGlobal && hoveredDropCardId === recipe.id;
            const pct =
              isRunning && typeof runningPercent === 'number'
                ? Math.max(4, Math.min(100, Math.round(runningPercent)))
                : null;

            return (
              <div
                key={recipe.id}
                onMouseEnter={() => onHoverDropCard(recipe.id)}
                onMouseLeave={() => onHoverDropCard(null)}
                className={cn(
                  'relative rounded-2xl bg-white dark:bg-[#252529] border transition-all p-5 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_18px_rgba(0,0,0,0.32)]',
                  isDropTarget
                    ? 'border-[#141416]/40 dark:border-white/35 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] -translate-y-0.5'
                    : 'border-slate-900/[0.055] dark:border-transparent hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.12)] dark:hover:bg-[#2a2a2f] dark:hover:shadow-[0_14px_32px_rgba(0,0,0,0.44)]'
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="min-w-0 cursor-pointer flex-1"
                      onClick={() => onEdit(recipe)}
                    >
                      <h2 className="text-[15px] font-semibold text-[#141416] dark:text-[#f2f2f6] truncate">
                        {recipe.name}
                      </h2>
                      {recipe.description && (
                        <p className="text-[12px] text-slate-500 dark:text-[#9696a2] mt-0.5 line-clamp-1">
                          {recipe.description}
                        </p>
                      )}
                    </div>

                    {/* Unclipped frosted ... menu */}
                    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label={`Options for ${recipe.name}`}
                        onClick={() =>
                          setOpenMenuId((cur) => (cur === recipe.id ? null : recipe.id))
                        }
                        className="h-7 w-7 rounded-lg text-slate-400 dark:text-[#868692] hover:text-[#141416] dark:hover:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {openMenuId === recipe.id && (
                        <div className="absolute right-0 mt-1 w-36 rounded-xl bg-white/95 dark:bg-[#2d2d33]/95 backdrop-blur-md border border-slate-900/[0.08] dark:border-transparent shadow-[0_14px_32px_-8px_rgba(15,23,42,0.16)] dark:shadow-[0_18px_40px_rgba(0,0,0,0.55)] p-1 z-30">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onEdit(recipe);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-[#141416] dark:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5 text-slate-500 dark:text-[#9898a6]" />
                            <span>Edit Canvas</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onDuplicate(recipe);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-[#141416] dark:text-[#f2f2f6] hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5 text-slate-500 dark:text-[#9898a6]" />
                            <span>Duplicate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onRequestDelete(recipe);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-500/15 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Step flow preview */}
                  <div
                    className="rounded-xl bg-[#f6f8fb] dark:bg-[#1c1c20] px-3 py-2.5 flex flex-wrap items-center gap-1.5 cursor-pointer"
                    onClick={() => onEdit(recipe)}
                  >
                    {steps.map((label, idx) => (
                      <React.Fragment key={`${label}-${idx}`}>
                        <span className="text-[11px] font-medium text-[#141416] dark:text-[#e4e4ec] bg-white dark:bg-[#2c2c33] px-2 py-0.5 rounded-md shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:shadow-none">
                          {label}
                        </span>
                        {idx < steps.length - 1 && (
                          <ArrowRight className="h-3 w-3 text-slate-400 dark:text-[#6e6e7a] shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Live progress strip when running on this card */}
                {isRunning && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#141416] dark:text-[#f2f2f6] font-medium inline-flex items-center gap-1.5 truncate">
                        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                        <span className="truncate">{runningDetail || 'Running...'}</span>
                      </span>
                      {pct !== null && (
                        <span className="text-slate-500 dark:text-[#9696a4] tabular-nums shrink-0">
                          {pct}%
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#141416] dark:bg-[#baa4eb] transition-[width] duration-200 ease-out"
                        style={{ width: `${pct ?? 18}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Card footer */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-900/[0.05] dark:border-white/[0.06]">
                  <div className="text-[11px] text-slate-500 dark:text-[#8e8e9a] truncate">
                    <span>
                      Next:{' '}
                      <span className="text-[#141416] dark:text-[#e4e4ec] font-medium">
                        {nextPreview}
                      </span>
                      {recipe.runCount > 0 ? ` · ${recipe.runCount} runs` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isRunning ? (
                      <button
                        type="button"
                        onClick={onCancelRun}
                        className="h-8 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/20 dark:hover:bg-rose-500/30 text-rose-600 dark:text-rose-300 text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Square className="h-2.5 w-2.5 fill-current" />
                        <span>Cancel</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onEdit(recipe)}
                          className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#313138] dark:hover:bg-[#3b3b44] text-[11.5px] font-medium text-[#141416] dark:text-[#f2f2f6] transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(runningRecipeId)}
                          onClick={() => onRunPickFolder(recipe)}
                          title="Run on an entire folder"
                          aria-label={`Run ${recipe.name} on a folder`}
                          className="h-8 w-8 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] dark:bg-[#313138] dark:hover:bg-[#3b3b44] disabled:opacity-45 text-slate-600 dark:text-[#c4c4d0] hover:text-[#141416] dark:hover:text-[#f2f2f6] inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <FolderInput className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(runningRecipeId)}
                          onClick={() => onRunPickFiles(recipe)}
                          className="h-8 px-3 rounded-xl bg-[#141416] hover:bg-slate-800 dark:bg-[#f2f2f6] dark:hover:bg-white disabled:opacity-45 text-white dark:text-[#141416] text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Run</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isDropTarget && (
                  <div className="pointer-events-none absolute inset-0 rounded-2xl bg-white/90 dark:bg-[#1e1e22]/90 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 border border-dashed border-[#141416]/40 dark:border-white/35">
                    <Upload className="h-5 w-5 text-[#141416] dark:text-[#f2f2f6]" />
                    <p className="text-xs font-semibold text-[#141416] dark:text-[#f2f2f6]">
                      Drop files or a folder to run {recipe.name}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
