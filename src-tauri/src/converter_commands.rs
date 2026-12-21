use crate::file_converter::{
    classify_file_kind, convert_image_file, convert_media_file, inspect_converter_paths,
    normalize_image_format, ConvertFileItem, ImageConvertOptions,
};
use crate::recipes_io::{unique_dir_path, unique_file_path};
use crate::recipes_store::sanitize_output_stem;
use crate::toolbox_history::{record_history_item, ToolboxHistoryItem};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter, State};

#[derive(Default)]
pub struct ConverterCancelState {
    active: Mutex<Option<Arc<AtomicBool>>>,
}

impl ConverterCancelState {
    pub fn begin(&self) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        if let Ok(mut guard) = self.active.lock() {
            if let Some(prev) = guard.replace(Arc::clone(&flag)) {
                prev.store(true, Ordering::SeqCst);
            }
        }
        flag
    }

    pub fn cancel(&self) {
        if let Ok(guard) = self.active.lock() {
            if let Some(flag) = guard.as_ref() {
                flag.store(true, Ordering::SeqCst);
            }
        }
    }

    pub fn finish(&self, flag: &Arc<AtomicBool>) {
        if let Ok(mut guard) = self.active.lock() {
            if let Some(current) = guard.as_ref() {
                if Arc::ptr_eq(current, flag) {
                    *guard = None;
                }
            }
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct RunFileConvertPayload {
    #[serde(rename = "inputPaths")]
    pub input_paths: Vec<String>,
    #[serde(rename = "outputDir")]
    pub output_dir: String,
    #[serde(rename = "targetFormat")]
    pub target_format: String,
    #[serde(default = "default_quality")]
    pub quality: u8,
    #[serde(rename = "maxDim", default)]
    pub max_dim: Option<u32>,
    #[serde(rename = "createSubfolder", default)]
    pub create_subfolder: bool,
}

fn default_quality() -> u8 {
    92
}

#[derive(Debug, Clone, Serialize)]
pub struct FileConvertProgressEvent {
    pub index: usize,
    pub total: usize,
    #[serde(rename = "fileName")]
    pub file_name: String,
    pub percent: u8,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct FileConvertResult {
    pub success: bool,
    #[serde(rename = "savedDir")]
    pub saved_dir: Option<String>,
    #[serde(rename = "fileCount")]
    pub file_count: usize,
    #[serde(rename = "totalBytes")]
    pub total_bytes: u64,
    #[serde(rename = "firstFilePath")]
    pub first_file_path: Option<String>,
    #[serde(rename = "outputKind")]
    pub output_kind: String, // "image" | "video" | "audio"
    pub canceled: bool,
    pub history_item: Option<ToolboxHistoryItem>,
    pub error: Option<String>,
}

#[tauri::command]
pub async fn toolbox_pick_convert_files() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let picked = rfd::FileDialog::new()
            .set_title("Choose Files to Convert")
            .add_filter(
                "Images, Video & Audio",
                &[
                    "png", "jpg", "jpeg", "webp", "bmp", "gif", "tif", "tiff", "mp4", "mkv",
                    "webm", "mov", "avi", "m4v", "mp3", "wav", "flac", "m4a", "ogg", "opus", "aac",
                ],
            )
            .add_filter(
                "Images",
                &["png", "jpg", "jpeg", "webp", "bmp", "gif", "tif", "tiff"],
            )
            .add_filter("Video", &["mp4", "mkv", "webm", "mov", "avi", "m4v"])
            .add_filter("Audio", &["mp3", "wav", "flac", "m4a", "ogg", "opus", "aac"])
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
pub async fn toolbox_pick_convert_folder() -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Choose Folder of Files to Convert")
            .pick_folder()
            .map(|p| p.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| format!("Folder picker failed: {}", e))
}

#[tauri::command]
pub async fn toolbox_inspect_convert_files(paths: Vec<String>) -> Result<Vec<ConvertFileItem>, String> {
    tauri::async_runtime::spawn_blocking(move || inspect_converter_paths(&paths))
        .await
        .map_err(|e| format!("Failed inspecting files: {}", e))
}

#[tauri::command]
pub async fn toolbox_cancel_file_convert(state: State<'_, ConverterCancelState>) -> Result<(), String> {
    state.cancel();
    Ok(())
}

fn target_output_kind(fmt: &str) -> &'static str {
    match fmt {
        "png" | "jpg" | "webp" | "tiff" | "bmp" => "image",
        "mp4" | "mkv" | "webm" | "gif" => "video",
        _ => "audio",
    }
}

#[tauri::command]
pub async fn toolbox_run_file_convert(
    app: AppHandle,
    cancel_state: State<'_, ConverterCancelState>,
    payload: RunFileConvertPayload,
) -> Result<FileConvertResult, String> {
    let cancel_flag = cancel_state.begin();
    let cancel_worker = Arc::clone(&cancel_flag);
    let app_clone = app.clone();

    let result = tauri::async_runtime::spawn_blocking(move || {
        let items = inspect_converter_paths(&payload.input_paths);
        if items.is_empty() {
            return FileConvertResult {
                success: false,
                saved_dir: None,
                file_count: 0,
                total_bytes: 0,
                first_file_path: None,
                output_kind: "image".to_string(),
                canceled: false,
                history_item: None,
                error: Some("Add at least one supported file to convert.".to_string()),
            };
        }

        let fmt_raw = payload.target_format.trim().to_ascii_lowercase();
        let out_kind = target_output_kind(&fmt_raw);
        let fmt_ext = if out_kind == "image" {
            normalize_image_format(&fmt_raw).to_string()
        } else {
            fmt_raw.clone()
        };

        let base_dir = PathBuf::from(&payload.output_dir);
        let target_dir = if payload.create_subfolder && items.len() > 1 {
            unique_dir_path(&base_dir, &format!("Converted {}", fmt_ext.to_uppercase()))
        } else {
            base_dir
        };
        if let Err(e) = fs::create_dir_all(&target_dir) {
            return FileConvertResult {
                success: false,
                saved_dir: None,
                file_count: 0,
                total_bytes: 0,
                first_file_path: None,
                output_kind: out_kind.to_string(),
                canceled: false,
                history_item: None,
                error: Some(format!("Could not create output folder: {}", e)),
            };
        }

        let total = items.len();
        let mut saved_files: Vec<PathBuf> = Vec::with_capacity(total);
        let mut total_bytes = 0u64;

        for (idx, item) in items.iter().enumerate() {
            if cancel_worker.load(Ordering::SeqCst) {
                return FileConvertResult {
                    success: false,
                    saved_dir: Some(target_dir.to_string_lossy().to_string()),
                    file_count: saved_files.len(),
                    total_bytes,
                    first_file_path: saved_files.first().map(|p| p.to_string_lossy().to_string()),
                    output_kind: out_kind.to_string(),
                    canceled: true,
                    history_item: None,
                    error: Some("Conversion canceled.".to_string()),
                };
            }

            let pct = (((idx as f64) / (total as f64)) * 95.0).round() as u8;
            let _ = app_clone.emit(
                "file-convert-progress",
                FileConvertProgressEvent {
                    index: idx + 1,
                    total,
                    file_name: item.file_name.clone(),
                    percent: pct.max(3),
                    detail: format!("Converting {} of {} · {}", idx + 1, total, item.file_name),
                },
            );

            let src_path = Path::new(&item.path);
            let stem = sanitize_output_stem(
                src_path
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("converted"),
            );
            let dest_path = unique_file_path(&target_dir, &stem, &fmt_ext);

            let conv_res = match classify_file_kind(src_path) {
                Some("image") if out_kind == "image" => convert_image_file(
                    src_path,
                    &dest_path,
                    &ImageConvertOptions {
                        format: fmt_ext.clone(),
                        quality: payload.quality,
                        max_dim: payload.max_dim,
                    },
                ),
                Some("video" | "audio") if out_kind != "image" => {
                    convert_media_file(Some(&app_clone), src_path, &dest_path, &fmt_ext, &cancel_worker)
                }
                _ => Err(format!(
                    "'{}' cannot be converted to {}.",
                    item.file_name,
                    fmt_ext.to_uppercase()
                )),
            };

            if let Err(err) = conv_res {
                let was_canceled = cancel_worker.load(Ordering::SeqCst);
                return FileConvertResult {
                    success: false,
                    saved_dir: Some(target_dir.to_string_lossy().to_string()),
                    file_count: saved_files.len(),
                    total_bytes,
                    first_file_path: saved_files.first().map(|p| p.to_string_lossy().to_string()),
                    output_kind: out_kind.to_string(),
                    canceled: was_canceled,
                    history_item: None,
                    error: Some(err),
                };
            }

            total_bytes += fs::metadata(&dest_path).map(|m| m.len()).unwrap_or(0);
            saved_files.push(dest_path);
        }

        let _ = app_clone.emit(
            "file-convert-progress",
            FileConvertProgressEvent {
                index: total,
                total,
                file_name: String::new(),
                percent: 100,
                detail: format!(
                    "Converted {} {}",
                    saved_files.len(),
                    if saved_files.len() == 1 { "file" } else { "files" }
                ),
            },
        );

        let first = saved_files.first().cloned();
        let history_item = first.as_ref().and_then(|first_path| {
            let label = if saved_files.len() == 1 {
                fmt_ext.to_uppercase()
            } else {
                format!("{} {} files", saved_files.len(), fmt_ext.to_uppercase())
            };
            let title = if saved_files.len() == 1 {
                first_path
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("Converted")
                    .to_string()
            } else {
                format!("Batch Convert ({})", fmt_ext.to_uppercase())
            };
            record_history_item(
                &app_clone,
                "file-converter",
                &title,
                first_path,
                &label,
                None,
                None,
            )
            .ok()
        });

        FileConvertResult {
            success: true,
            saved_dir: Some(target_dir.to_string_lossy().to_string()),
            file_count: saved_files.len(),
            total_bytes,
            first_file_path: first.map(|p| p.to_string_lossy().to_string()),
            output_kind: out_kind.to_string(),
            canceled: false,
            history_item,
            error: None,
        }
    })
    .await
    .map_err(|e| format!("File converter worker crashed: {}", e));

    cancel_state.finish(&cancel_flag);
    result
}
