import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  RecipeDefinition,
  RecipeLogoInfo,
  RecipeProgressEvent,
  RecipeRunResult,
  RecipeSampleImageInfo,
} from '@shared/types/recipes';

const RECIPES_FALLBACK_KEY = 'solstice_recipes_v1';

function readLocalRecipes(): RecipeDefinition[] {
  try {
    return JSON.parse(localStorage.getItem(RECIPES_FALLBACK_KEY) || '[]');
  } catch {
    return [];
  }
}

export const tauriRecipesBridge = {
  recipesList: async (): Promise<RecipeDefinition[]> => {
    try {
      return await invoke<RecipeDefinition[]>('recipes_list');
    } catch {
      return readLocalRecipes();
    }
  },

  recipesSave: async (recipe: RecipeDefinition): Promise<RecipeDefinition[]> => {
    try {
      return await invoke<RecipeDefinition[]>('recipes_save', { recipe });
    } catch {
      const next = [recipe, ...readLocalRecipes().filter((r) => r.id !== recipe.id)];
      try {
        localStorage.setItem(RECIPES_FALLBACK_KEY, JSON.stringify(next));
      } catch {
        // Ignore browser storage fallback errors
      }
      return next;
    }
  },

  recipesDelete: async (recipeId: string): Promise<RecipeDefinition[]> => {
    try {
      return await invoke<RecipeDefinition[]>('recipes_delete', { recipeId });
    } catch {
      const next = readLocalRecipes().filter((r) => r.id !== recipeId);
      try {
        localStorage.setItem(RECIPES_FALLBACK_KEY, JSON.stringify(next));
      } catch {
        // Ignore browser storage fallback errors
      }
      return next;
    }
  },

  recipesPickInputFiles: async (): Promise<string[]> => {
    try {
      return await invoke<string[]>('recipes_pick_input_files');
    } catch {
      return [];
    }
  },

  recipesPickInputFolder: async (): Promise<string | null> => {
    try {
      return await invoke<string | null>('recipes_pick_input_folder');
    } catch {
      return null;
    }
  },

  recipesPickExportFolder: async (): Promise<string | null> => {
    try {
      return await invoke<string | null>('recipes_pick_export_folder');
    } catch {
      return null;
    }
  },

  recipesPickLogo: async (): Promise<RecipeLogoInfo | null> => {
    return await invoke<RecipeLogoInfo | null>('recipes_pick_logo');
  },

  recipesReadLogoPreview: async (
    logoId: string,
    fileName?: string
  ): Promise<RecipeLogoInfo | null> => {
    try {
      return await invoke<RecipeLogoInfo>('recipes_read_logo_preview', {
        logoId,
        fileName: fileName ?? null,
      });
    } catch {
      return null;
    }
  },

  recipesRemoveLogoBg: async (
    logoId: string,
    fileName?: string
  ): Promise<RecipeLogoInfo | null> => {
    return await invoke<RecipeLogoInfo>('recipes_remove_logo_bg', {
      logoId,
      fileName: fileName ?? null,
    });
  },

  recipesReadSampleImage: async (
    inputPaths: string[]
  ): Promise<RecipeSampleImageInfo | null> => {
    try {
      return await invoke<RecipeSampleImageInfo | null>('recipes_read_sample_image', {
        inputPaths,
      });
    } catch {
      return null;
    }
  },

  recipesPickSampleImage: async (): Promise<RecipeSampleImageInfo | null> => {
    try {
      return await invoke<RecipeSampleImageInfo | null>('recipes_pick_sample_image');
    } catch {
      return null;
    }
  },

  recipesCancelRun: async (): Promise<boolean> => {
    try {
      return await invoke<boolean>('recipes_cancel_run');
    } catch {
      return false;
    }
  },

  recipesRun: async (
    recipe: RecipeDefinition,
    inputPaths: string[],
    runId: string
  ): Promise<RecipeRunResult> => {
    return await invoke<RecipeRunResult>('recipes_run', {
      recipe,
      inputPaths,
      runId,
    });
  },

  onRecipeProgress: (callback: (payload: RecipeProgressEvent) => void): (() => void) => {
    let unsubscribed = false;
    let unlistenFn: (() => void) | null = null;
    listen<RecipeProgressEvent>('recipe-run-progress', (event) => {
      if (!unsubscribed) callback(event.payload);
    })
      .then((fn) => {
        if (unsubscribed) fn();
        else unlistenFn = fn;
      })
      .catch(() => {});
    return () => {
      unsubscribed = true;
      unlistenFn?.();
    };
  },
};
