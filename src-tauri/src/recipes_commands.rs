use crate::recipes_runner::execute_recipe_sync;
use crate::recipes_store::{
    delete_recipe_in_dir, get_solstice_recipes_dir, list_recipes_in_dir, save_recipe_in_dir,
};
use crate::recipes_types::{RecipeDefinition, RecipeRunResult};
use tauri::AppHandle;

#[tauri::command]
pub async fn recipes_list(app: AppHandle) -> Result<Vec<RecipeDefinition>, String> {
    let dir = get_solstice_recipes_dir(&app);
    tauri::async_runtime::spawn_blocking(move || list_recipes_in_dir(&dir))
        .await
        .map_err(|e| format!("Failed listing recipes: {}", e))
}

#[tauri::command]
pub async fn recipes_save(
    app: AppHandle,
    recipe: RecipeDefinition,
) -> Result<Vec<RecipeDefinition>, String> {
    let dir = get_solstice_recipes_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        save_recipe_in_dir(&dir, &recipe)?;
        Ok(list_recipes_in_dir(&dir))
    })
    .await
    .map_err(|e| format!("Failed saving recipe: {}", e))?
}

#[tauri::command]
pub async fn recipes_delete(
    app: AppHandle,
    recipe_id: String,
) -> Result<Vec<RecipeDefinition>, String> {
    let dir = get_solstice_recipes_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        delete_recipe_in_dir(&dir, &recipe_id)?;
        Ok(list_recipes_in_dir(&dir))
    })
    .await
    .map_err(|e| format!("Failed deleting recipe: {}", e))?
}

#[tauri::command]
pub async fn recipes_pick_input_files() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let picked = rfd::FileDialog::new()
            .set_title("Choose Files to Run Recipe On")
            .add_filter(
                "PDFs & Images",
                &["pdf", "png", "jpg", "jpeg", "webp", "bmp", "gif"],
            )
            .pick_files();
        picked
            .unwrap_or_default()
            .into_iter()
            .map(|p| p.to_string_lossy().to_string())
            .collect()
    })
    .await
    .map_err(|e| format!("File picker failed: {}", e))
}

#[tauri::command]
pub async fn recipes_pick_export_folder() -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Choose Output Folder for Recipe")
            .pick_folder()
            .map(|p| p.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| format!("Folder picker failed: {}", e))
}

#[tauri::command]
pub async fn recipes_run(
    app: AppHandle,
    recipe: RecipeDefinition,
    input_paths: Vec<String>,
    run_id: String,
) -> Result<RecipeRunResult, String> {
    let app_clone = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        execute_recipe_sync(&app_clone, recipe, input_paths, &run_id)
    })
    .await
    .map_err(|e| format!("Recipe run failed: {}", e))
}
