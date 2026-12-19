use crate::docs_save::atomic_write_bytes;
use crate::whiteboard_engine::*;
use crate::whiteboard_types::*;
use base64::Engine;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[tauri::command]
pub async fn whiteboard_open_file(
    app: AppHandle,
    file_path: Option<String>,
) -> Result<WhiteboardOpenResult, String> {
    let source_path = match file_path {
        Some(p) => PathBuf::from(p),
        None => {
            let whiteboards_dir = get_solstice_whiteboards_dir(&app);
            let handle = rfd::AsyncFileDialog::new()
                .set_title("Open Whiteboard")
                .set_directory(&whiteboards_dir)
                .add_filter(
                    "Solstice Whiteboard",
                    &["excalidraw", "json", "tldr", "solstice"],
                )
                .add_filter("All Files", &["*"])
                .pick_file()
                .await;

            match handle {
                Some(h) => h.path().to_path_buf(),
                None => {
                    return Ok(WhiteboardOpenResult {
                        success: false,
                        canceled: Some(true),
                        title: None,
                        content: None,
                        file_path: None,
                        error: None,
                    });
                }
            }
        }
    };

    let app_clone = app.clone();
    let source_str = source_path.to_string_lossy().to_string();

    tauri::async_runtime::spawn_blocking(move || {
        let working_path = match ensure_working_whiteboard(&app_clone, &source_str) {
            Ok(p) => p,
            Err(err) => {
                return WhiteboardOpenResult {
                    success: false,
                    canceled: None,
                    title: None,
                    content: None,
                    file_path: Some(source_str),
                    error: Some(err),
                };
            }
        };

        match fs::read_to_string(&working_path) {
            Ok(content) => {
                let raw_stem = working_path
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("Untitled whiteboard");
                let title = sanitize_whiteboard_title(raw_stem);

                WhiteboardOpenResult {
                    success: true,
                    canceled: None,
                    title: Some(title),
                    content: Some(content),
                    file_path: Some(working_path.to_string_lossy().to_string()),
                    error: None,
                }
            }
            Err(err) => WhiteboardOpenResult {
                success: false,
                canceled: None,
                title: None,
                content: None,
                file_path: Some(working_path.to_string_lossy().to_string()),
                error: Some(format!("Failed to read whiteboard file: {}", err)),
            },
        }
    })
    .await
    .map_err(|e| format!("Failed to join whiteboard open task: {}", e))
}

#[tauri::command]
pub async fn whiteboard_auto_save(
    app: AppHandle,
    payload: WhiteboardAutoSavePayload,
) -> Result<WhiteboardAutoSaveResult, String> {
    let app_clone = app.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let (target_path, clean_title) = save_working_whiteboard(
            &app_clone,
            &payload.title,
            &payload.content,
            payload.file_path.as_deref(),
            payload.draft_id.as_deref(),
        )?;

        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        Ok(WhiteboardAutoSaveResult {
            success: true,
            file_path: target_path.to_string_lossy().to_string(),
            title: clean_title,
            last_saved: now,
            error: None,
        })
    })
    .await
    .map_err(|e| format!("Failed to join whiteboard auto-save task: {}", e))?
}

#[tauri::command]
pub async fn whiteboard_save_file(
    app: AppHandle,
    payload: WhiteboardSavePayload,
) -> Result<WhiteboardSaveResult, String> {
    let clean_title = sanitize_whiteboard_title(&payload.title);
    let default_file_name = format!("{}.excalidraw", clean_title);

    let default_dir = app
        .path()
        .download_dir()
        .unwrap_or_else(|_| get_solstice_whiteboards_dir(&app));

    let handle = rfd::AsyncFileDialog::new()
        .set_title("Save Whiteboard Copy As")
        .set_directory(&default_dir)
        .set_file_name(&default_file_name)
        .add_filter("Excalidraw Whiteboard (*.excalidraw)", &["excalidraw"])
        .add_filter("Solstice Whiteboard (*.solstice)", &["solstice"])
        .add_filter("JSON Document (*.json)", &["json"])
        .save_file()
        .await;

    let Some(h) = handle else {
        return Ok(WhiteboardSaveResult {
            success: false,
            canceled: Some(true),
            file_path: None,
            title: None,
            is_external: None,
            error: None,
        });
    };

    let path = h.path().to_path_buf();
    let whiteboards_dir = get_solstice_whiteboards_dir(&app);
    let content = payload.content;

    tauri::async_runtime::spawn_blocking(move || {
        atomic_write_bytes(&path, content.as_bytes())?;
        let is_external = !is_inside_dir(&path, &whiteboards_dir);
        let title = path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&clean_title)
            .to_string();

        Ok(WhiteboardSaveResult {
            success: true,
            canceled: None,
            file_path: if is_external {
                None
            } else {
                Some(path.to_string_lossy().to_string())
            },
            title: if is_external { None } else { Some(title) },
            is_external: Some(is_external),
            error: None,
        })
    })
    .await
    .map_err(|e| format!("Failed to join whiteboard save task: {}", e))?
}

#[tauri::command]
pub async fn whiteboard_export_file(
    app: AppHandle,
    payload: WhiteboardExportPayload,
) -> Result<WhiteboardExportResult, String> {
    let format = payload.format.to_lowercase();
    let ext = match format.as_str() {
        "png" => "png",
        "svg" => "svg",
        "excalidraw" => "excalidraw",
        "json" => "json",
        _ => "png",
    };

    let default_name = payload
        .default_name
        .unwrap_or_else(|| "whiteboard".to_string());
    let clean_name = sanitize_whiteboard_title(&default_name);
    let file_name = format!("{}.{}", clean_name, ext);

    let downloads_dir = app
        .path()
        .download_dir()
        .unwrap_or_else(|_| get_solstice_whiteboards_dir(&app));

    let mut dialog = rfd::AsyncFileDialog::new()
        .set_title(format!("Export Whiteboard as {}", ext.to_uppercase()))
        .set_directory(&downloads_dir)
        .set_file_name(&file_name);

    dialog = match ext {
        "png" => dialog.add_filter("PNG Image (*.png)", &["png"]),
        "svg" => dialog.add_filter("SVG Vector (*.svg)", &["svg"]),
        "excalidraw" => dialog.add_filter("Excalidraw File (*.excalidraw)", &["excalidraw"]),
        "json" => dialog.add_filter("JSON Snapshot (*.json)", &["json"]),
        _ => dialog.add_filter("All Files", &["*"]),
    };

    let Some(h) = dialog.save_file().await else {
        return Ok(WhiteboardExportResult {
            success: false,
            canceled: Some(true),
            file_path: None,
            error: None,
        });
    };

    let path = h.path().to_path_buf();
    let data = payload.data;
    let is_png = ext == "png";

    tauri::async_runtime::spawn_blocking(move || {
        if is_png {
            let raw_data = if let Some(idx) = data.find(',') {
                &data[idx + 1..]
            } else {
                &data
            };
            let bytes = base64::engine::general_purpose::STANDARD
                .decode(raw_data)
                .map_err(|e| format!("Base64 decoding failed: {}", e))?;
            atomic_write_bytes(&path, &bytes)?;
        } else {
            atomic_write_bytes(&path, data.as_bytes())?;
        }

        Ok(WhiteboardExportResult {
            success: true,
            canceled: None,
            file_path: Some(path.to_string_lossy().to_string()),
            error: None,
        })
    })
    .await
    .map_err(|e| format!("Failed to join whiteboard export task: {}", e))?
}
