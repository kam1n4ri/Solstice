use crate::toolbox_history::{
    clear_history, list_history, record_history_item, remove_history_item, ToolboxHistoryItem,
};
use crate::ytdlp_engine::{
    build_format_label, probe_media_url, run_ytdlp_download, DownloadMediaPayload,
    DownloadProgressEvent, MediaUrlInfo,
};
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, Manager};

#[derive(Default)]
pub struct YtdlpCancelState {
    pub active_cancel: Mutex<Option<Arc<AtomicBool>>>,
}

#[derive(Debug, Serialize)]
pub struct DownloadMediaResult {
    pub success: bool,
    pub files: Vec<ToolboxHistoryItem>,
    pub error: Option<String>,
}

fn default_downloads_solstice_dir(app: &AppHandle) -> PathBuf {
    let base = app
        .path()
        .download_dir()
        .or_else(|_| app.path().document_dir())
        .unwrap_or_else(|_| PathBuf::from("."));
    base.join("Solstice")
}

#[tauri::command]
pub fn toolbox_default_download_dir(app: AppHandle) -> String {
    let dir = default_downloads_solstice_dir(&app);
    let _ = fs::create_dir_all(&dir);
    dir.to_string_lossy().to_string()
}

#[tauri::command]
pub async fn toolbox_pick_download_folder(
    current_dir: Option<String>,
) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut dialog = rfd::FileDialog::new().set_title("Choose Download Folder");
        if let Some(dir) = current_dir {
            let p = PathBuf::from(dir);
            if p.is_dir() {
                dialog = dialog.set_directory(p);
            }
        }
        dialog.pick_folder().map(|p| p.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| format!("Folder picker failed: {}", e))
}

#[tauri::command]
pub async fn toolbox_probe_media_url(
    app: AppHandle,
    url: String,
) -> Result<MediaUrlInfo, String> {
    tauri::async_runtime::spawn_blocking(move || probe_media_url(Some(&app), &url))
        .await
        .map_err(|e| format!("Media probe failed: {}", e))?
}

#[tauri::command]
pub fn toolbox_cancel_media_download(
    state: tauri::State<'_, YtdlpCancelState>,
) -> Result<(), String> {
    if let Ok(guard) = state.active_cancel.lock() {
        if let Some(flag) = guard.as_ref() {
            flag.store(true, Ordering::SeqCst);
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn toolbox_download_media(
    app: AppHandle,
    payload: DownloadMediaPayload,
    cancel_state: tauri::State<'_, YtdlpCancelState>,
) -> Result<DownloadMediaResult, String> {
    let cancel = Arc::new(AtomicBool::new(false));
    {
        let mut guard = cancel_state
            .active_cancel
            .lock()
            .map_err(|_| "Cancel lock poisoned")?;
        if let Some(prev) = guard.take() {
            prev.store(true, Ordering::SeqCst);
        }
        *guard = Some(cancel.clone());
    }

    let app_clone = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let _ = app_clone.emit(
            "ytdlp-download-progress",
            DownloadProgressEvent {
                stage: "start".to_string(),
                detail: "Connecting...".to_string(),
                percent: 2,
                speed: None,
                eta: None,
            },
        );

        match run_ytdlp_download(Some(&app_clone), &payload, &cancel, |ev| {
            let _ = app_clone.emit("ytdlp-download-progress", ev);
        }) {
            Ok(paths) => {
                let fmt_label = build_format_label(&payload);
                let mut recorded = Vec::with_capacity(paths.len());
                for p in &paths {
                    let title = if paths.len() == 1 {
                        payload
                            .title_hint
                            .as_deref()
                            .filter(|s| !s.trim().is_empty())
                            .unwrap_or_else(|| {
                                p.file_stem()
                                    .and_then(|s| s.to_str())
                                    .unwrap_or("Downloaded Media")
                            })
                    } else {
                        p.file_stem()
                            .and_then(|s| s.to_str())
                            .unwrap_or("Downloaded Media")
                    };
                    if let Ok(item) = record_history_item(
                        &app_clone,
                        "video-downloader",
                        title,
                        p,
                        &fmt_label,
                        Some(payload.url.clone()),
                        payload.thumbnail_url.clone(),
                    ) {
                        recorded.push(item);
                    }
                }
                let _ = app_clone.emit(
                    "ytdlp-download-progress",
                    DownloadProgressEvent {
                        stage: "done".to_string(),
                        detail: "Download complete".to_string(),
                        percent: 100,
                        speed: None,
                        eta: None,
                    },
                );
                DownloadMediaResult {
                    success: true,
                    files: recorded,
                    error: None,
                }
            }
            Err(e) => DownloadMediaResult {
                success: false,
                files: Vec::new(),
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("Download failed: {}", e))
}

#[tauri::command]
pub fn toolbox_history_list(app: AppHandle) -> Result<Vec<ToolboxHistoryItem>, String> {
    list_history(&app)
}

#[tauri::command]
pub fn toolbox_history_remove(
    app: AppHandle,
    id: String,
) -> Result<Vec<ToolboxHistoryItem>, String> {
    remove_history_item(&app, &id)
}

#[tauri::command]
pub fn toolbox_history_clear(app: AppHandle) -> Result<(), String> {
    clear_history(&app)
}

/// Opens a Toolbox output file in the OS default player (validated against Toolbox History!).
#[tauri::command]
pub fn toolbox_open_output_file(app: AppHandle, file_path: String) -> Result<(), String> {
    let target = Path::new(&file_path);
    if !target.is_file() {
        return Err("File no longer exists at that location.".to_string());
    }
    let canon = target.canonicalize().map_err(|e| e.to_string())?;
    let history = list_history(&app)?;
    let allowed = history.iter().any(|it| {
        Path::new(&it.file_path)
            .canonicalize()
            .map(|p| p == canon)
            .unwrap_or(false)
    });
    if !allowed {
        return Err("Only files recorded in Toolbox History can be opened here.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let clean_target = crate::engine_paths::clean_native_path(canon.clone());
        std::process::Command::new("cmd")
            .args(["/C", "start", ""])
            .arg(&clean_target)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Could not open file: {}", e))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&canon)
            .spawn()
            .map_err(|e| format!("Could not open file: {}", e))?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&canon)
            .spawn()
            .map_err(|e| format!("Could not open file: {}", e))?;
    }
    Ok(())
}
