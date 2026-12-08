use base64::Engine;
use std::fs;
use std::path::PathBuf;
use tauri::AppHandle;

use crate::photo_engine::{
    get_solstice_photos_dir, get_unique_photo_path, is_inside_dir, lookup_working_copy,
    read_image_as_data_url, register_working_copy, sanitize_photo_title,
};
use crate::photo_types::{
    PhotoExportResponse, PhotoOpenResponse, PhotoPickImageResponse, PhotoSaveResponse,
};

fn read_photo_path_payload(app: &AppHandle, path: &PathBuf) -> PhotoOpenResponse {
    if !path.is_file() {
        return PhotoOpenResponse::err(format!("File not found: {}", path.display()));
    }

    let photos_dir = get_solstice_photos_dir(app);
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default();
    let title = path
        .file_stem()
        .and_then(|s| s.to_str())
        .map(sanitize_photo_title)
        .unwrap_or_else(|| "Untitled photo".to_string());

    if ext == "solphoto" || ext == "json" {
        if is_inside_dir(path, &photos_dir) {
            return match fs::read_to_string(path) {
                Ok(content) => PhotoOpenResponse {
                    success: true,
                    file_path: Some(path.to_string_lossy().to_string()),
                    source_path: None,
                    title: Some(title),
                    is_project: Some(true),
                    project_json: Some(content),
                    image_data_url: None,
                    error: None,
                },
                Err(e) => PhotoOpenResponse::err(format!("Failed to read project: {}", e)),
            };
        }

        let ext_str = path.to_string_lossy().to_string();
        if let Some(existing) = lookup_working_copy(app, &ext_str) {
            if let Ok(content) = fs::read_to_string(&existing) {
                return PhotoOpenResponse {
                    success: true,
                    file_path: Some(existing.to_string_lossy().to_string()),
                    source_path: Some(ext_str),
                    title: Some(title),
                    is_project: Some(true),
                    project_json: Some(content),
                    image_data_url: None,
                    error: None,
                };
            }
        }

        return match fs::read_to_string(path) {
            Ok(content) => {
                let target = get_unique_photo_path(&photos_dir, &title, None);
                if fs::write(&target, &content).is_ok() {
                    let target_str = target.to_string_lossy().to_string();
                    register_working_copy(app, &ext_str, &target_str);
                    PhotoOpenResponse {
                        success: true,
                        file_path: Some(target_str),
                        source_path: Some(ext_str),
                        title: Some(title),
                        is_project: Some(true),
                        project_json: Some(content),
                        image_data_url: None,
                        error: None,
                    }
                } else {
                    PhotoOpenResponse::err("Failed to create working copy in Solstice Photos")
                }
            }
            Err(e) => PhotoOpenResponse::err(format!("Failed to read external project: {}", e)),
        };
    }

    let ext_str = path.to_string_lossy().to_string();
    if let Some(existing) = lookup_working_copy(app, &ext_str) {
        if let Ok(content) = fs::read_to_string(&existing) {
            return PhotoOpenResponse {
                success: true,
                file_path: Some(existing.to_string_lossy().to_string()),
                source_path: Some(ext_str),
                title: Some(title),
                is_project: Some(true),
                project_json: Some(content),
                image_data_url: None,
                error: None,
            };
        }
    }

    match read_image_as_data_url(path) {
        Ok(data_url) => PhotoOpenResponse {
            success: true,
            file_path: None,
            source_path: Some(ext_str),
            title: Some(title),
            is_project: Some(false),
            project_json: None,
            image_data_url: Some(data_url),
            error: None,
        },
        Err(e) => PhotoOpenResponse::err(e),
    }
}

#[tauri::command]
pub async fn photo_open_file(app: AppHandle, file_path: Option<String>) -> Result<PhotoOpenResponse, String> {
    if let Some(p) = file_path {
        return tauri::async_runtime::spawn_blocking(move || {
            read_photo_path_payload(&app, &PathBuf::from(p))
        })
        .await
        .map_err(|e| e.to_string());
    }

    let picked = tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Open Photo or Project")
            .add_filter(
                "Images & Solstice Photo",
                &["png", "jpg", "jpeg", "webp", "svg", "gif", "bmp", "solphoto"],
            )
            .pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    match picked {
        Some(path) => tauri::async_runtime::spawn_blocking(move || {
            read_photo_path_payload(&app, &path)
        })
        .await
        .map_err(|e| e.to_string()),
        None => Ok(PhotoOpenResponse {
            success: false,
            file_path: None,
            source_path: None,
            title: None,
            is_project: None,
            project_json: None,
            image_data_url: None,
            error: None,
        }),
    }
}

#[tauri::command]
pub async fn photo_pick_image_layer() -> Result<PhotoPickImageResponse, String> {
    let picked = tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Add Image Layer")
            .add_filter("Images", &["png", "jpg", "jpeg", "webp", "svg", "gif", "bmp"])
            .pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    match picked {
        Some(path) => tauri::async_runtime::spawn_blocking(move || {
            let title = path
                .file_stem()
                .and_then(|s| s.to_str())
                .map(sanitize_photo_title)
                .unwrap_or_else(|| "Image layer".to_string());
            match read_image_as_data_url(&path) {
                Ok(data_url) => PhotoPickImageResponse {
                    success: true,
                    title: Some(title),
                    image_data_url: Some(data_url),
                    error: None,
                },
                Err(e) => PhotoPickImageResponse {
                    success: false,
                    title: None,
                    image_data_url: None,
                    error: Some(e),
                },
            }
        })
        .await
        .map_err(|e| e.to_string()),
        None => Ok(PhotoPickImageResponse {
            success: false,
            title: None,
            image_data_url: None,
            error: None,
        }),
    }
}

#[tauri::command]
pub fn photo_auto_save(
    app: AppHandle,
    project_json: String,
    title: String,
    current_path: Option<String>,
    source_path: Option<String>,
) -> PhotoSaveResponse {
    let dir = get_solstice_photos_dir(&app);
    let safe_title = sanitize_photo_title(&title);

    let target_path = if let Some(cp) = current_path.as_deref() {
        let p = PathBuf::from(cp);
        if is_inside_dir(&p, &dir) {
            let desired = get_unique_photo_path(&dir, &safe_title, Some(cp));
            if desired != p && p.exists() {
                let _ = fs::rename(&p, &desired);
            }
            desired
        } else {
            get_unique_photo_path(&dir, &safe_title, None)
        }
    } else {
        get_unique_photo_path(&dir, &safe_title, None)
    };

    if let Err(e) = fs::write(&target_path, &project_json) {
        return PhotoSaveResponse {
            success: false,
            file_path: None,
            title: None,
            error: Some(format!("Failed to save project: {}", e)),
        };
    }

    let final_str = target_path.to_string_lossy().to_string();
    if let Some(src) = source_path.as_deref() {
        register_working_copy(&app, src, &final_str);
    }

    PhotoSaveResponse {
        success: true,
        file_path: Some(final_str),
        title: Some(safe_title),
        error: None,
    }
}

#[tauri::command]
pub async fn photo_export_file(
    title: String,
    format: String,
    data_base64: String,
) -> Result<PhotoExportResponse, String> {
    let safe_title = sanitize_photo_title(&title);
    let ext = match format.to_lowercase().as_str() {
        "jpg" | "jpeg" => "jpg",
        "webp" => "webp",
        "solphoto" => "solphoto",
        _ => "png",
    };

    let target = tauri::async_runtime::spawn_blocking(move || {
        rfd::FileDialog::new()
            .set_title("Export Image")
            .set_file_name(format!("{}.{}", safe_title, ext))
            .add_filter(ext.to_uppercase(), &[ext])
            .save_file()
    })
    .await
    .map_err(|e| e.to_string())?;

    let Some(save_path) = target else {
        return Ok(PhotoExportResponse {
            success: false,
            file_path: None,
            error: None,
        });
    };

    let bytes = if ext == "solphoto" {
        data_base64.into_bytes()
    } else {
        base64::engine::general_purpose::STANDARD
            .decode(data_base64)
            .map_err(|e| format!("Invalid image export data: {}", e))?
    };

    fs::write(&save_path, bytes).map_err(|e| format!("Failed to export: {}", e))?;
    Ok(PhotoExportResponse {
        success: true,
        file_path: Some(save_path.to_string_lossy().to_string()),
        error: None,
    })
}
