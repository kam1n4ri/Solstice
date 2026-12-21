use base64::Engine;
use image::codecs::jpeg::JpegEncoder;
use image::codecs::png::{CompressionType, FilterType as PngFilter, PngEncoder};
use image::{DynamicImage, ImageEncoder};
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use tauri::{ipc::{Request, Response}, AppHandle};

use crate::photo_cleanup::prune_orphan_photo_assets;
use crate::photo_engine::{
    atomic_write_bytes, get_photo_assets_dir, get_photo_previews_dir, get_solstice_photos_dir,
    ingest_image_lossless, lookup_working_copy, preview_file_for_project, read_preview_data_url,
    record_working_copy, resolve_asset_path, sanitize_stem, unique_project_path,
    update_working_copy_path,
};
use crate::photo_types::{PhotoAssetInfo, PhotoOpenResult, PhotoRecentItem, PhotoSaveResult};

fn write_preview_from_dynamic(
    img: &DynamicImage,
    previews_dir: &Path,
    project_path: &Path,
) {
    let thumb = img.thumbnail(480, 480).to_rgb8();
    let mut out = Cursor::new(Vec::new());
    let encoder = JpegEncoder::new_with_quality(&mut out, 84);
    if thumb.write_with_encoder(encoder).is_ok() {
        let target = preview_file_for_project(previews_dir, project_path);
        let _ = atomic_write_bytes(&target, &out.into_inner());
    }
}

fn is_solphoto_file(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("solphoto"))
        .unwrap_or(false)
}

#[tauri::command]
pub async fn photo_pick_image_files(multiple: Option<bool>) -> Result<Vec<String>, String> {
    let allow_multi = multiple.unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        let dialog = rfd::FileDialog::new()
            .set_title("Open Image or Solstice Photo Project")
            .add_filter(
                "Images & Projects",
                &["png", "jpg", "jpeg", "webp", "tif", "tiff", "bmp", "gif", "solphoto"],
            );
        if allow_multi {
            dialog
                .pick_files()
                .unwrap_or_default()
                .into_iter()
                .map(|p| p.to_string_lossy().to_string())
                .collect()
        } else {
            dialog
                .pick_file()
                .map(|p| vec![p.to_string_lossy().to_string()])
                .unwrap_or_default()
        }
    })
    .await
    .map_err(|e| format!("File picker failed: {}", e))
}

#[tauri::command]
pub async fn photo_open_file(
    app: AppHandle,
    file_path: Option<String>,
) -> Result<PhotoOpenResult, String> {
    let selected_path = match file_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p),
        _ => {
            let picked = tauri::async_runtime::spawn_blocking(|| {
                rfd::FileDialog::new()
                    .set_title("Open Image or Solstice Photo Project")
                    .add_filter(
                        "Images & Projects",
                        &["png", "jpg", "jpeg", "webp", "tif", "tiff", "bmp", "gif", "solphoto"],
                    )
                    .pick_file()
            })
            .await
            .map_err(|e| format!("File dialog failed: {}", e))?;

            match picked {
                Some(p) => p,
                None => return Ok(PhotoOpenResult::canceled()),
            }
        }
    };

    let photos_dir = get_solstice_photos_dir(&app);
    let assets_dir = get_photo_assets_dir(&app);
    let previews_dir = get_photo_previews_dir(&app);

    tauri::async_runtime::spawn_blocking(move || {
        if !selected_path.is_file() {
            return PhotoOpenResult::err("File not found");
        }

        // 1. Direct .solphoto project open
        if is_solphoto_file(&selected_path) {
            return match fs::read_to_string(&selected_path) {
                Ok(json) => PhotoOpenResult {
                    success: true,
                    canceled: None,
                    kind: Some("project".to_string()),
                    file_path: Some(selected_path.to_string_lossy().to_string()),
                    file_name: selected_path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .map(|s| s.to_string()),
                    project_json: Some(json),
                    asset: None,
                    error: None,
                },
                Err(e) => PhotoOpenResult::err(format!("Failed to read project: {}", e)),
            };
        }

        // 2. Check existing working-copy mapping so re-opening never creates duplicates
        if let Some(existing_proj) = lookup_working_copy(&photos_dir, &selected_path) {
            if let Ok(json) = fs::read_to_string(&existing_proj) {
                return PhotoOpenResult {
                    success: true,
                    canceled: None,
                    kind: Some("project".to_string()),
                    file_path: Some(existing_proj.to_string_lossy().to_string()),
                    file_name: existing_proj
                        .file_name()
                        .and_then(|n| n.to_str())
                        .map(|s| s.to_string()),
                    project_json: Some(json),
                    asset: None,
                    error: None,
                };
            }
        }

        // 3. Lossless ingest into .assets/ + assign isolated .solphoto working copy path
        match ingest_image_lossless(&selected_path, &assets_dir) {
            Ok((asset, decoded)) => {
                let stem = selected_path
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("Untitled");
                let proj_path = unique_project_path(&photos_dir, stem);
                write_preview_from_dynamic(&decoded, &previews_dir, &proj_path);
                record_working_copy(&photos_dir, &selected_path, &proj_path);
                PhotoOpenResult {
                    success: true,
                    canceled: None,
                    kind: Some("image".to_string()),
                    file_path: Some(proj_path.to_string_lossy().to_string()),
                    file_name: proj_path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .map(|s| s.to_string()),
                    project_json: None,
                    asset: Some(asset),
                    error: None,
                }
            }
            Err(e) => PhotoOpenResult::err(e),
        }
    })
    .await
    .map_err(|e| format!("Photo open worker failed: {}", e))
}

#[tauri::command]
pub async fn photo_import_layer_image(
    app: AppHandle,
    file_path: Option<String>,
) -> Result<Option<PhotoAssetInfo>, String> {
    let selected = match file_path {
        Some(p) if !p.trim().is_empty() => PathBuf::from(p),
        _ => {
            let picked = tauri::async_runtime::spawn_blocking(|| {
                rfd::FileDialog::new()
                    .set_title("Place Image as Layer")
                    .add_filter("Images", &["png", "jpg", "jpeg", "webp", "tif", "tiff", "bmp", "gif"])
                    .pick_file()
            })
            .await
            .map_err(|e| format!("Dialog failed: {}", e))?;
            match picked {
                Some(p) => p,
                None => return Ok(None),
            }
        }
    };
    let assets_dir = get_photo_assets_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        let (asset, _) = ingest_image_lossless(&selected, &assets_dir)?;
        Ok(Some(asset))
    })
    .await
    .map_err(|e| format!("Import layer worker failed: {}", e))?
}

#[tauri::command]
pub async fn photo_read_asset_raw(app: AppHandle, asset_id: String) -> Result<Response, String> {
    let assets_dir = get_photo_assets_dir(&app);
    let bytes = tauri::async_runtime::spawn_blocking(move || {
        let path = resolve_asset_path(&assets_dir, &asset_id)?;
        fs::read(&path).map_err(|e| format!("Failed to read asset bytes: {}", e))
    })
    .await
    .map_err(|e| format!("Asset read worker failed: {}", e))??;

    Ok(Response::new(bytes))
}

#[tauri::command]
pub async fn photo_save_asset_raw(app: AppHandle, request: Request<'_>) -> Result<String, String> {
    let asset_id = request
        .headers()
        .get("x-photo-asset-id")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .trim()
        .to_string();

    if asset_id.is_empty()
        || asset_id.contains("..")
        || asset_id.contains('/')
        || asset_id.contains('\\')
        || !asset_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.')
    {
        return Err("Invalid asset id".to_string());
    }

    let raw_bytes: Vec<u8> = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) => bytes.clone(),
        tauri::ipc::InvokeBody::Json(_) => {
            return Err("Expected raw binary asset payload".to_string());
        }
    };
    if raw_bytes.is_empty() {
        return Err("Empty asset payload".to_string());
    }

    let assets_dir = get_photo_assets_dir(&app);
    let id_clone = asset_id.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let target = assets_dir.join(&id_clone);
        atomic_write_bytes(&target, &raw_bytes)?;
        Ok::<String, String>(id_clone)
    })
    .await
    .map_err(|e| format!("Save asset worker failed: {}", e))?
}

/// Receives raw RGBA bytes and encodes fast lossless PNG on a native background Rust thread
/// so releasing a brush/retouch stroke NEVER freezes the UI thread.
#[tauri::command]
pub async fn photo_save_rgba_asset_raw(
    app: AppHandle,
    request: Request<'_>,
) -> Result<String, String> {
    let headers = request.headers();
    let get_h = |key: &str| -> String {
        headers
            .get(key)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("")
            .trim()
            .to_string()
    };

    let asset_id = get_h("x-photo-asset-id");
    if asset_id.is_empty()
        || asset_id.contains("..")
        || asset_id.contains('/')
        || asset_id.contains('\\')
        || !asset_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.')
    {
        return Err("Invalid asset id".to_string());
    }

    let width: u32 = get_h("x-photo-width")
        .parse()
        .map_err(|_| "Missing x-photo-width".to_string())?;
    let height: u32 = get_h("x-photo-height")
        .parse()
        .map_err(|_| "Missing x-photo-height".to_string())?;

    let raw_bytes: Vec<u8> = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) => bytes.clone(),
        tauri::ipc::InvokeBody::Json(_) => {
            return Err("Expected raw RGBA binary payload".to_string());
        }
    };
    let expected = (width as usize)
        .checked_mul(height as usize)
        .and_then(|px| px.checked_mul(4))
        .ok_or_else(|| "Asset dimensions overflow".to_string())?;
    if raw_bytes.len() != expected {
        return Err(format!(
            "RGBA length mismatch (got {}, expected {})",
            raw_bytes.len(),
            expected
        ));
    }

    let assets_dir = get_photo_assets_dir(&app);
    let id_clone = asset_id.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let mut encoded = Cursor::new(Vec::new());
        let encoder = PngEncoder::new_with_quality(
            &mut encoded,
            CompressionType::Fast,
            PngFilter::Sub,
        );
        encoder
            .write_image(&raw_bytes, width, height, image::ExtendedColorType::Rgba8)
            .map_err(|e| format!("PNG encode failed: {}", e))?;
        let target = assets_dir.join(&id_clone);
        atomic_write_bytes(&target, &encoded.into_inner())?;
        Ok::<String, String>(id_clone)
    })
    .await
    .map_err(|e| format!("Save RGBA asset worker failed: {}", e))?
}

#[tauri::command]
pub async fn photo_create_project(
    app: AppHandle,
    title: String,
    project_json: String,
) -> Result<PhotoSaveResult, String> {
    let photos_dir = get_solstice_photos_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        let path = unique_project_path(&photos_dir, &title);
        match atomic_write_bytes(&path, project_json.as_bytes()) {
            Ok(()) => PhotoSaveResult {
                success: true,
                file_path: Some(path.to_string_lossy().to_string()),
                file_name: path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .map(|s| s.to_string()),
                canceled: None,
                error: None,
            },
            Err(e) => PhotoSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("Create project worker failed: {}", e))
}

#[tauri::command]
pub async fn photo_save_project(
    app: AppHandle,
    file_path: String,
    project_json: String,
    preview_base64: Option<String>,
) -> Result<PhotoSaveResult, String> {
    let photos_dir = get_solstice_photos_dir(&app);
    let previews_dir = get_photo_previews_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        let target = PathBuf::from(&file_path);
        let canon_dir = photos_dir.canonicalize().unwrap_or(photos_dir.clone());
        let parent_ok = target
            .parent()
            .and_then(|p| p.canonicalize().ok())
            .map(|p| p.starts_with(&canon_dir))
            .unwrap_or(false);
        if !parent_ok {
            return PhotoSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: None,
                error: Some("Refusing to write project outside Solstice Photos workspace".to_string()),
            };
        }

        if let Err(e) = atomic_write_bytes(&target, project_json.as_bytes()) {
            return PhotoSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: None,
                error: Some(e),
            };
        }

        if let Some(b64) = preview_base64 {
            let clean = b64.split(',').next_back().unwrap_or(&b64);
            if let Ok(raw) = base64::engine::general_purpose::STANDARD.decode(clean) {
                let prev_path = preview_file_for_project(&previews_dir, &target);
                let _ = atomic_write_bytes(&prev_path, &raw);
            }
        }

        // Sweep any superseded stroke snapshots or orphaned assets no longer referenced by any .solphoto
        prune_orphan_photo_assets(&photos_dir, 15);

        PhotoSaveResult {
            success: true,
            file_path: Some(target.to_string_lossy().to_string()),
            file_name: target
                .file_name()
                .and_then(|n| n.to_str())
                .map(|s| s.to_string()),
            canceled: None,
            error: None,
        }
    })
    .await
    .map_err(|e| format!("Save project worker failed: {}", e))
}

#[tauri::command]
pub async fn photo_list_recent(app: AppHandle) -> Result<Vec<PhotoRecentItem>, String> {
    let photos_dir = get_solstice_photos_dir(&app);
    let previews_dir = get_photo_previews_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        // Sweep orphaned hidden assets (e.g. if .solphoto files were deleted outside Solstice)
        prune_orphan_photo_assets(&photos_dir, 60);

        let mut items = Vec::new();
        if let Ok(entries) = fs::read_dir(&photos_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if !path.is_file() || !is_solphoto_file(&path) {
                    continue;
                }
                let meta = entry.metadata().ok();
                let file_size = meta.as_ref().map(|m| m.len()).unwrap_or(0);
                let last_modified = meta
                    .and_then(|m| m.modified().ok())
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map(|d| d.as_millis() as u64)
                    .unwrap_or(0);
                let file_name = path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("Untitled.solphoto")
                    .to_string();

                let (width, height) = fs::read_to_string(&path)
                    .ok()
                    .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok())
                    .map(|v| {
                        (
                            v.get("width").and_then(|x| x.as_u64()).map(|x| x as u32),
                            v.get("height").and_then(|x| x.as_u64()).map(|x| x as u32),
                        )
                    })
                    .unwrap_or((None, None));

                items.push(PhotoRecentItem {
                    file_path: path.to_string_lossy().to_string(),
                    file_name,
                    file_size,
                    last_modified,
                    width,
                    height,
                    preview_data_url: read_preview_data_url(&previews_dir, &path),
                });
            }
        }
        items.sort_by(|a, b| b.last_modified.cmp(&a.last_modified));
        items
    })
    .await
    .map_err(|e| format!("List recent worker failed: {}", e))
}

#[tauri::command]
pub async fn photo_rename_project(
    app: AppHandle,
    old_path: String,
    new_title: String,
) -> Result<PhotoSaveResult, String> {
    let photos_dir = get_solstice_photos_dir(&app);
    let previews_dir = get_photo_previews_dir(&app);
    tauri::async_runtime::spawn_blocking(move || {
        let old = PathBuf::from(&old_path);
        let stem = sanitize_stem(&new_title);
        let target = photos_dir.join(format!("{}.solphoto", stem));
        if target == old {
            return PhotoSaveResult {
                success: true,
                file_path: Some(old_path),
                file_name: target.file_name().and_then(|n| n.to_str()).map(|s| s.to_string()),
                canceled: None,
                error: None,
            };
        }
        let final_target = if target.exists() {
            unique_project_path(&photos_dir, &stem)
        } else {
            target
        };
        if let Err(e) = fs::rename(&old, &final_target) {
            return PhotoSaveResult {
                success: false,
                file_path: None,
                file_name: None,
                canceled: None,
                error: Some(format!("Rename failed: {}", e)),
            };
        }
        let old_prev = preview_file_for_project(&previews_dir, &old);
        let new_prev = preview_file_for_project(&previews_dir, &final_target);
        if old_prev.is_file() {
            let _ = fs::rename(&old_prev, &new_prev);
        }
        update_working_copy_path(&photos_dir, &old, &final_target);
        PhotoSaveResult {
            success: true,
            file_path: Some(final_target.to_string_lossy().to_string()),
            file_name: final_target
                .file_name()
                .and_then(|n| n.to_str())
                .map(|s| s.to_string()),
            canceled: None,
            error: None,
        }
    })
    .await
    .map_err(|e| format!("Rename worker failed: {}", e))
}
