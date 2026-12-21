use crate::recipes_io::RecipesCancelState;
use crate::recipes_logo::{
    build_sample_image_preview, import_logo_from_path, read_saved_logo_info,
    remove_saved_logo_background, RecipeLogoInfo, RecipeSampleImageInfo,
};
use crate::recipes_runner::execute_recipe_sync;
use crate::recipes_store::{
    delete_recipe_in_dir, get_solstice_recipes_dir, list_recipes_in_dir, save_recipe_in_dir,
};
use crate::recipes_types::{RecipeDefinition, RecipeRunResult};
use tauri::{AppHandle, State};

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
                &["pdf", "png", "jpg", "jpeg", "webp", "bmp", "gif", "tif", "tiff"],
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
pub async fn recipes_pick_input_folder() -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Choose Folder to Run Recipe On")
            .pick_folder()
            .map(|p| p.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| format!("Folder picker failed: {}", e))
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
pub async fn recipes_pick_logo(app: AppHandle) -> Result<Option<RecipeLogoInfo>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let picked = rfd::FileDialog::new()
            .set_title("Choose Brand Logo or Watermark Image")
            .add_filter(
                "Logo Images",
                &["png", "webp", "jpg", "jpeg", "tif", "tiff", "bmp"],
            )
            .pick_file();
        match picked {
            Some(path) => import_logo_from_path(&app, &path).map(Some),
            None => Ok(None),
        }
    })
    .await
    .map_err(|e| format!("Logo picker failed: {}", e))?
}

#[tauri::command]
pub async fn recipes_read_logo_preview(
    app: AppHandle,
    logo_id: String,
    file_name: Option<String>,
) -> Result<RecipeLogoInfo, String> {
    let fallback = file_name.unwrap_or_else(|| "logo.png".to_string());
    tauri::async_runtime::spawn_blocking(move || read_saved_logo_info(&app, &logo_id, &fallback))
        .await
        .map_err(|e| format!("Failed reading saved logo: {}", e))?
}

#[tauri::command]
pub async fn recipes_remove_logo_bg(
    app: AppHandle,
    logo_id: String,
    file_name: Option<String>,
) -> Result<RecipeLogoInfo, String> {
    let fallback = file_name.unwrap_or_else(|| "logo.png".to_string());
    tauri::async_runtime::spawn_blocking(move || {
        remove_saved_logo_background(&app, &logo_id, &fallback)
    })
    .await
    .map_err(|e| format!("Logo background removal failed: {}", e))?
}

#[tauri::command]
pub async fn recipes_read_sample_image(
    input_paths: Vec<String>,
) -> Result<Option<RecipeSampleImageInfo>, String> {
    tauri::async_runtime::spawn_blocking(move || build_sample_image_preview(&input_paths))
        .await
        .map_err(|e| format!("Failed reading sample preview: {}", e))?
}

#[tauri::command]
pub async fn recipes_pick_sample_image() -> Result<Option<RecipeSampleImageInfo>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let picked = rfd::FileDialog::new()
            .set_title("Choose a Sample Image for Logo Placement")
            .add_filter(
                "Images",
                &["png", "jpg", "jpeg", "webp", "bmp", "gif", "tif", "tiff"],
            )
            .pick_file();
        match picked {
            Some(path) => build_sample_image_preview(&[path.to_string_lossy().to_string()]),
            None => Ok(None),
        }
    })
    .await
    .map_err(|e| format!("Sample image picker failed: {}", e))?
}

#[tauri::command]
pub fn recipes_cancel_run(cancel_state: State<'_, RecipesCancelState>) -> bool {
    cancel_state.cancel()
}

#[tauri::command]
pub async fn recipes_run(
    app: AppHandle,
    cancel_state: State<'_, RecipesCancelState>,
    recipe: RecipeDefinition,
    input_paths: Vec<String>,
    run_id: String,
) -> Result<RecipeRunResult, String> {
    let cancel_flag = cancel_state.begin();
    let cancel_flag_worker = cancel_flag.clone();
    let app_clone = app.clone();
    let res = tauri::async_runtime::spawn_blocking(move || {
        execute_recipe_sync(&app_clone, recipe, input_paths, &run_id, cancel_flag_worker)
    })
    .await
    .map_err(|e| format!("Recipe run failed: {}", e));
    cancel_state.finish(&cancel_flag);
    res
}
