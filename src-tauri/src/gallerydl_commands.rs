use crate::gallerydl_engine::{
    probe_gallery_url, run_gallerydl_download, DownloadGalleryPayload, GalleryProgressEvent,
    GalleryUrlInfo,
};
use crate::toolbox_history::{record_history_item, ToolboxHistoryItem};
use serde::Serialize;
use std::fs;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};

#[derive(Default)]
pub struct GalleryDlCancelState {
    pub active_cancel: Mutex<Option<Arc<AtomicBool>>>,
}

#[derive(Debug, Serialize)]
pub struct DownloadGalleryResult {
    pub success: bool,
    #[serde(rename = "savedDir")]
    pub saved_dir: Option<String>,
    #[serde(rename = "fileCount")]
    pub file_count: usize,
    #[serde(rename = "totalBytes")]
    pub total_bytes: u64,
    #[serde(rename = "firstFilePath")]
    pub first_file_path: Option<String>,
    pub history_item: Option<ToolboxHistoryItem>,
    pub error: Option<String>,
}

#[tauri::command]
pub async fn toolbox_probe_gallery_url(
    app: AppHandle,
    url: String,
) -> Result<GalleryUrlInfo, String> {
    tauri::async_runtime::spawn_blocking(move || probe_gallery_url(Some(&app), &url))
        .await
        .map_err(|e| format!("Gallery probe failed: {}", e))?
}

#[tauri::command]
pub fn toolbox_cancel_gallery_download(
    state: tauri::State<'_, GalleryDlCancelState>,
) -> Result<(), String> {
    if let Ok(guard) = state.active_cancel.lock() {
        if let Some(flag) = guard.as_ref() {
            flag.store(true, Ordering::SeqCst);
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn toolbox_download_gallery(
    app: AppHandle,
    payload: DownloadGalleryPayload,
    cancel_state: tauri::State<'_, GalleryDlCancelState>,
) -> Result<DownloadGalleryResult, String> {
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
            "gallerydl-download-progress",
            GalleryProgressEvent {
                stage: "start".to_string(),
                detail: "Connecting...".to_string(),
                downloaded: 0,
                percent: 4,
            },
        );

        match run_gallerydl_download(Some(&app_clone), &payload, &cancel, |ev| {
            let _ = app_clone.emit("gallerydl-download-progress", ev);
        }) {
            Ok((dest_dir, files)) => {
                let count = files.len();
                let total_bytes: u64 = files
                    .iter()
                    .filter_map(|p| fs::metadata(p).ok().map(|m| m.len()))
                    .sum();
                let first_file = files.first().cloned();
                let fmt_text = if payload.output_format == "original" {
                    "Original".to_string()
                } else {
                    payload.output_format.to_uppercase()
                };
                let label = if count == 1 {
                    format!("Photo · {}", fmt_text)
                } else {
                    format!("{} Photos · {}", count, fmt_text)
                };
                let title = payload
                    .title_hint
                    .as_deref()
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or("Downloaded Photos");

                let history_item = first_file.as_ref().and_then(|first| {
                    record_history_item(
                        &app_clone,
                        "photo-downloader",
                        title,
                        first,
                        &label,
                        Some(payload.url.clone()),
                        payload.thumbnail_url.clone(),
                    )
                    .ok()
                });

                let _ = app_clone.emit(
                    "gallerydl-download-progress",
                    GalleryProgressEvent {
                        stage: "done".to_string(),
                        detail: "Download complete".to_string(),
                        downloaded: count,
                        percent: 100,
                    },
                );

                DownloadGalleryResult {
                    success: count > 0,
                    saved_dir: Some(dest_dir.to_string_lossy().to_string()),
                    file_count: count,
                    total_bytes,
                    first_file_path: first_file.map(|p| p.to_string_lossy().to_string()),
                    history_item,
                    error: if count == 0 {
                        Some("No new photos were downloaded.".to_string())
                    } else {
                        None
                    },
                }
            }
            Err(e) => DownloadGalleryResult {
                success: false,
                saved_dir: None,
                file_count: 0,
                total_bytes: 0,
                first_file_path: None,
                history_item: None,
                error: Some(e),
            },
        }
    })
    .await
    .map_err(|e| format!("Photo download failed: {}", e))
}
