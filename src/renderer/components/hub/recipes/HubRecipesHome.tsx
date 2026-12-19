import React, { useState } from 'react';
import {
  ArrowRight,
  Copy,
  Loader2,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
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
  hoveredDropCardId: string | null;
  isDraggingGlobal: boolean;
  lastResult: { recipeName: string; result: RecipeRunResult } | null;
  onCreateNew: () => void;
  onEdit: (recipe: RecipeDefinition) => void;
  onDuplicate: (recipe: RecipeDefinition) => void;
  onRequestDelete: (recipe: RecipeDefinition) => void;
  onRunPickFiles: (recipe: RecipeDefinition) => void;
  onHoverDropCard: (id: string | null) => void;
  onOpenOutput: (tool: ToolId, filePath: string) => void;
  onRevealPath: (filePath: string) => void;
  onDismissResult: () => void;
}

export const HubRecipesHome: React.FC<HubRecipesHomeProps> = ({
  recipes,
  runningRecipeId,
  runningDetail,
  hoveredDropCardId,
  isDraggingGlobal,
  lastResult,
  onCreateNew,
  onEdit,
  onDuplicate,
  onRequestDelete,
  onRunPickFiles,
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
              <span className="text-xs text-slate-400">{recipes.length}</span>
            )}
          </div>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Build reusable visual flows once, then drop files to run them automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="h-9 px-3.5 rounded-xl bg-surface-container-lowest text-on-surface text-xs font-medium shadow-[0_1px_3px_rgba(15,23,42,0.06)] border border-outline-variant/25 hover:bg-white active:scale-[0.98] inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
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

      {/* Clean empty state — no pre-baked recipes */}
      {recipes.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-900/[0.055] shadow-[0_1px_3px_rgba(15,23,42,0.04)] px-8 py-16 text-center space-y-4">
          <div className="h-11 w-11 rounded-2xl bg-[#f6f8fb] text-slate-500 flex items-center justify-center mx-auto">
            <Workflow className="h-5 w-5" />
          </div>
          <div className="space-y-1.5 max-w-sm mx-auto">
            <h2 className="text-[15px] font-semibold text-[#141416]">No recipes yet</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Connect steps on a visual canvas — like turning a PDF into crisp images, rebuilding it as a new PDF, and numbering it automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onCreateNew}
            className="h-9 px-4 rounded-xl bg-[#141416] hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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

            return (
              <div
                key={recipe.id}
                onMouseEnter={() => onHoverDropCard(recipe.id)}
                onMouseLeave={() => onHoverDropCard(null)}
                className={cn(
                  'relative rounded-2xl bg-white border transition-all p-5 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]',
                  isDropTarget
                    ? 'border-[#141416]/40 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.16)] -translate-y-0.5'
                    : 'border-slate-900/[0.055] hover:-translate-y-0.5 hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.12)]'
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="min-w-0 cursor-pointer flex-1"
                      onClick={() => onEdit(recipe)}
                    >
                      <h2 className="text-[15px] font-semibold text-[#141416] truncate">
                        {recipe.name}
                      </h2>
                      {recipe.description && (
                        <p className="text-[12px] text-slate-500 mt-0.5 line-clamp-1">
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
                        className="h-7 w-7 rounded-lg text-slate-400 hover:text-[#141416] hover:bg-slate-900/[0.05] inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {openMenuId === recipe.id && (
                        <div className="absolute right-0 mt-1 w-36 rounded-xl bg-white/95 backdrop-blur-md border border-slate-900/[0.08] shadow-[0_14px_32px_-8px_rgba(15,23,42,0.16)] p-1 z-30">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onEdit(recipe);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-[#141416] hover:bg-slate-900/[0.05] flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5 text-slate-500" />
                            <span>Edit Canvas</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onDuplicate(recipe);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-[#141416] hover:bg-slate-900/[0.05] flex items-center gap-2 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5 text-slate-500" />
                            <span>Duplicate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              onRequestDelete(recipe);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs text-rose-600 hover:bg-rose-50/70 flex items-center gap-2 cursor-pointer"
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
                    className="rounded-xl bg-[#f6f8fb] px-3 py-2.5 flex flex-wrap items-center gap-1.5 cursor-pointer"
                    onClick={() => onEdit(recipe)}
                  >
                    {steps.map((label, idx) => (
                      <React.Fragment key={`${label}-${idx}`}>
                        <span className="text-[11px] font-medium text-[#141416] bg-white px-2 py-0.5 rounded-md shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
                          {label}
                        </span>
                        {idx < steps.length - 1 && (
                          <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                {/* Card footer: counter & run action */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-900/[0.05]">
                  <div className="text-[11px] text-slate-500 truncate">
                    {isRunning ? (
                      <span className="text-[#141416] font-medium inline-flex items-center gap-1.5">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>{runningDetail || 'Running...'}</span>
                      </span>
                    ) : (
                      <span>
                        Next: <span className="text-[#141416] font-medium">{nextPreview}</span>
                        {recipe.runCount > 0 ? ` · ${recipe.runCount} runs` : ''}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(recipe)}
                      className="h-8 px-2.5 rounded-xl bg-[#f6f8fb] hover:bg-slate-900/[0.06] text-[11.5px] font-medium text-[#141416] transition-colors cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(runningRecipeId)}
                      onClick={() => onRunPickFiles(recipe)}
                      className="h-8 px-3 rounded-xl bg-[#141416] hover:bg-slate-800 disabled:opacity-45 text-white text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Run</span>
                    </button>
                  </div>
                </div>

                {isDropTarget && (
                  <div className="pointer-events-none absolute inset-0 rounded-2xl bg-white/90 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 border border-dashed border-[#141416]/40">
                    <Upload className="h-5 w-5 text-[#141416]" />
                    <p className="text-xs font-semibold text-[#141416]">
                      Drop to run {recipe.name}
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
